import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME =
  process.env.CHROME_BIN ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DEBUG_PORT = 9341;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const openChrome = async () => {
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${mkdtempSync(join(tmpdir(), 'trailblzrs-shots-'))}`,
      '--hide-scrollbars',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  await sleep(2500);

  const targets = await (
    await fetch(`http://localhost:${DEBUG_PORT}/json`)
  ).json();
  const socket = new WebSocket(
    targets.find((target) => target.type === 'page').webSocketDebuggerUrl,
  );
  await new Promise((resolve) => socket.addEventListener('open', resolve));

  let nextId = 0;
  const pending = new Map();
  const listeners = new Map();
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const id = ++nextId;
      pending.set(id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) return pending.get(message.id)?.(message.result);
    listeners.get(message.method)?.(message.params);
  });

  return {
    send,
    on: (method, handler) => listeners.set(method, handler),
    evaluate: async (expression) =>
      (
        await send('Runtime.evaluate', {
          expression,
          returnByValue: true,
          awaitPromise: true,
        })
      ).result?.value,
    close: () => {
      socket.close();
      chrome.kill();
    },
  };
};

/** Answers every `/api/` request of `baseUrl` from `respond`, so no server is reached. */
export const mockApi = async ({ send, on }, baseUrl, respond) => {
  on('Fetch.requestPaused', async ({ requestId, request }) => {
    const url = new URL(request.url);
    const { status, body } = respond({
      path: url.pathname,
      method: request.method,
      searchParams: url.searchParams,
    });
    await send('Fetch.fulfillRequest', {
      requestId,
      responseCode: status,
      responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
      body: Buffer.from(JSON.stringify(body)).toString('base64'),
    });
  });
  await send('Fetch.enable', {
    patterns: [{ urlPattern: `${new URL(baseUrl).origin}/api/*` }],
  });
};

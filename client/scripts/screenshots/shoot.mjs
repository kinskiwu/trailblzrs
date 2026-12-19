import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { respond } from './fixtures.mjs';

const [, , baseUrl, pagePath, outDir, prefix, readySelector = 'h2'] =
  process.argv;
if (!prefix) {
  console.error(
    'usage: node shoot.mjs <base-url> <path> <out-dir> <prefix> [ready-selector]',
  );
  process.exit(1);
}

const CHROME =
  process.env.CHROME_BIN ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DEBUG_PORT = 9341;
const VIEWPORTS = [
  { width: 390, height: 844, mobile: true },
  { width: 1280, height: 900, mobile: false },
];
const SCHEMES = ['light', 'dark'];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

mkdirSync(outDir, { recursive: true });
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

let theme = 'light';
let nextId = 0;
const pending = new Map();
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const id = ++nextId;
    pending.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) =>
  (await send('Runtime.evaluate', { expression, returnByValue: true })).result
    ?.value;

socket.addEventListener('message', async ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) return pending.get(message.id)?.(message.result);
  if (message.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = message.params;
  const url = new URL(request.url);
  const { status, body } = respond(
    {
      path: url.pathname,
      method: request.method,
      searchParams: url.searchParams,
    },
    { theme },
  );
  await send('Fetch.fulfillRequest', {
    requestId,
    responseCode: status,
    responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
    body: Buffer.from(JSON.stringify(body)).toString('base64'),
  });
});

const appOrigin = new URL(baseUrl).origin;
await send('Page.enable');
await send('Fetch.enable', {
  patterns: [{ urlPattern: `${appOrigin}/api/*` }],
});

for (const { width, height, mobile } of VIEWPORTS) {
  for (const scheme of SCHEMES) {
    theme = scheme;
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile,
    });
    await send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: scheme }],
    });
    await send('Page.navigate', { url: `${baseUrl}${pagePath}` });
    for (let attempt = 0; attempt < 60; attempt++) {
      await sleep(500);
      if (
        await evaluate(
          `!!document.querySelector(${JSON.stringify(readySelector)})`,
        )
      )
        break;
    }
    await sleep(1500);
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(
      join(outDir, `${prefix}-${width}-${scheme}.png`),
      Buffer.from(data, 'base64'),
    );
    console.log(`${prefix}-${width}-${scheme}`);
  }
}

socket.close();
chrome.kill();
process.exit(0);

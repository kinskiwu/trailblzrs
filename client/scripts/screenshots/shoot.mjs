import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mockApi, openChrome, sleep } from './chrome.mjs';
import { respond } from './fixtures.mjs';

const [, , baseUrl, pagePath, outDir, prefix, readySelector = 'h2'] =
  process.argv;
if (!prefix) {
  console.error(
    'usage: node shoot.mjs <base-url> <path> <out-dir> <prefix> [ready-selector]',
  );
  process.exit(1);
}

const VIEWPORTS = [
  { width: 390, height: 844, mobile: true },
  { width: 1280, height: 900, mobile: false },
];
const SCHEMES = ['light', 'dark'];
mkdirSync(outDir, { recursive: true });
const chrome = await openChrome();
const { send, evaluate } = chrome;

let theme = 'light';
await send('Page.enable');
await mockApi(chrome, baseUrl, (request) => respond(request, { theme }));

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

chrome.close();
process.exit(0);

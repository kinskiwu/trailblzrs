// Captures the README screens and frames them into docs/design/images/readme-*.webp.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mockApi, openChrome, sleep } from './chrome.mjs';
import { respond } from './readme-fixtures.mjs';

const [, , baseUrl, shotsDir, ...picked] = process.argv;
if (!shotsDir) {
  console.error('usage: node readme.mjs <base-url> <shots-dir> [shot...]');
  process.exit(1);
}

const PHONE = { width: 390, height: 844, mobile: true };
const TABLET = { width: 768, height: 1024, mobile: true };
const DESKTOP = { width: 1280, height: 800, mobile: false };
const MAP = {
  path: '/?view=map&state=UT&type=national-park&park=care',
  ready: '.gm-style',
  settle: 6000,
  map: true,
};
const EDIT = {
  path: '/trips/utah5/edit',
  ready: 'button[aria-label^="Reorder"]',
};
// The app asks for the location only when the visitor picks this sort.
const PICK_NEAREST = `(() => {
  const select = document.querySelector('select[aria-label="Sort by"]');
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'nearest');
  select.dispatchEvent(new Event('change', { bubbles: true }));
})()`;

const SHOTS = {
  landing: { ...PHONE, path: '/', ready: 'h2', signedOut: true },
  explore: { ...PHONE, path: '/', ready: 'li img', act: PICK_NEAREST },
  sheet: { ...PHONE, path: '/?park=zion', ready: '[role=dialog] img' },
  'map-phone': { ...PHONE, ...MAP },
  edit: { ...PHONE, ...EDIT },
  trips: { ...PHONE, path: '/trips', ready: 'h2' },
  day: { ...PHONE, path: '/trips/utah5?day=2', ready: 'h1' },
  tablet: { ...TABLET, ...EDIT },
  'map-desktop': { ...DESKTOP, ...MAP },
};

const gallery = (shots) => ({
  width: 1800,
  height: 1168,
  frames: shots.map(([shot, caption], index) => ({
    shot,
    caption,
    x: 30 + index * 618,
    y: 20,
    screen: 481,
    bezel: 12,
    radius: 62,
  })),
});

const IMAGES = {
  // The phone and tablet end above the map's Google logo and credit, which must stay readable.
  'readme-devices': {
    width: 1800,
    height: 860,
    frames: [
      {
        shot: 'map-desktop',
        x: 222,
        y: 16,
        screen: 1230,
        bezel: 6,
        top: 28,
        radius: 14,
      },
      { shot: 'tablet', x: 1264, y: 88, screen: 493, bezel: 10, radius: 28 },
      { shot: 'day', x: 23, y: 119, screen: 291, bezel: 8, radius: 40 },
    ],
  },
  'readme-phones-find': gallery([
    ['landing', 'Start your road trip'],
    ['explore', 'Explore nearby parks'],
    ['sheet', 'Read up on a park'],
  ]),
  'readme-phones-plan': gallery([
    ['map-phone', 'Find parks on the map'],
    ['edit', 'Plan your trip'],
    ['trips', 'Keep every trip'],
  ]),
};

const FONT = import.meta
  .resolve('@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff2');

const frameHtml = ({ shot, caption, x, y, screen, bezel, top, radius }) => {
  const { width, height } = SHOTS[shot];
  const screenHeight = Math.round((screen * height) / width);
  const barHeight = top ?? bezel;
  const outerWidth = screen + 2 * bezel;
  const outerHeight = screenHeight + barHeight + bezel;
  const dots = top
    ? ['#ff5f57', '#febc2e', '#28c840']
        .map(
          (colour, index) =>
            `<i style="left:${12 + index * 16}px;background:${colour}"></i>`,
        )
        .join('')
    : '';
  const label = caption
    ? `<p style="left:${x}px;top:${y + outerHeight + 30}px;width:${outerWidth}px">${caption}</p>`
    : '';
  return `<div style="left:${x}px;top:${y}px;width:${outerWidth}px;height:${outerHeight}px;border-radius:${radius}px">${dots}<img src="${shot}.png" style="left:${bezel - 1}px;top:${barHeight - 1}px;width:${screen}px;height:${screenHeight}px;border-radius:${Math.max(radius - bezel, 4)}px"></div>${label}`;
};

const pageHtml = (frames) => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Jakarta; src: url(${FONT}); font-weight: 700; }
body { margin: 0; }
div, img, p, i { position: absolute; }
div { box-sizing: border-box; background: #151a2b; border: 1px solid #3a4157; box-shadow: 0 10px 28px rgb(0 0 0 / 28%); }
i { top: 9px; width: 10px; height: 10px; border-radius: 50%; }
p { margin: 0; font: 700 30px/44px Jakarta; text-align: center; color: #868d99; }
</style>${frames.map(frameHtml).join('')}`;

const unknown = picked.filter((name) => !Object.hasOwn(SHOTS, name));
if (unknown.length) throw new Error(`unknown shot: ${unknown.join(', ')}`);

mkdirSync(shotsDir, { recursive: true });
const chrome = await openChrome();
const { send, on, evaluate } = chrome;

let shot;
let mapError;
await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await mockApi(chrome, baseUrl, (request) =>
  respond(request, { theme: 'dark', signedOut: shot.signedOut }),
);
// Only the error's name is printed: Google's message holds the page address.
on('Runtime.consoleAPICalled', ({ args }) => {
  const text = args.map((arg) => arg.value ?? '').join(' ');
  mapError ??= text.match(/\w+MapError/)?.[0];
});
await send('Browser.grantPermissions', {
  origin: new URL(baseUrl).origin,
  permissions: ['geolocation'],
});
await send('Emulation.setGeolocationOverride', {
  latitude: 36.17,
  longitude: -115.14,
  accuracy: 10,
});
await send('Emulation.setEmulatedMedia', {
  features: [{ name: 'prefers-color-scheme', value: 'dark' }],
});

for (const name of picked.length ? picked : Object.keys(SHOTS)) {
  shot = SHOTS[name];
  const { width, height, mobile, path, ready, act, settle = 3000 } = shot;
  await send('Page.navigate', { url: 'about:blank' });
  // The trip pages mount a map off screen; blocking it there saves a billed map load.
  await send('Network.setBlockedURLs', {
    urls: shot.map ? [] : ['*maps.googleapis.com*'],
  });
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 2,
    mobile,
  });
  await send('Page.navigate', { url: `${baseUrl}${path}` });
  let found = false;
  for (let attempt = 0; attempt < 60 && !found; attempt++) {
    await sleep(500);
    found = await evaluate(
      `!!document.querySelector(${JSON.stringify(ready)})`,
    );
  }
  if (act) await evaluate(act);
  await sleep(settle);
  await evaluate('document.fonts.ready.then(() => 1)');
  const mapBroke =
    shot.map &&
    (mapError ||
      (await evaluate(`!!document.querySelector('.gm-err-container')`)));
  if (!found || mapBroke) {
    const reason = shot.map
      ? 'no map drew; check VITE_GOOGLE_MAPS_BROWSER_KEY and VITE_GOOGLE_MAPS_MAP_ID'
      : 'the screen did not load';
    console.error(`${name} failed: ${mapError ?? reason}`);
    chrome.close();
    process.exit(1);
  }
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(shotsDir, `${name}.png`), Buffer.from(data, 'base64'));
  console.log(name);
}

const missing = Object.values(IMAGES)
  .flatMap(({ frames }) => frames.map((frame) => `${frame.shot}.png`))
  .filter((file) => !existsSync(join(shotsDir, file)));
if (missing.length) {
  console.error(`missing shots in ${shotsDir}: ${missing.join(', ')}`);
  chrome.close();
  process.exit(1);
}

const outDir = new URL('../../../docs/design/images/', import.meta.url);
await send('Network.setBlockedURLs', { urls: [] });
await send('Emulation.setDefaultBackgroundColorOverride', {
  color: { r: 0, g: 0, b: 0, a: 0 },
});
for (const [name, { width, height, frames }] of Object.entries(IMAGES)) {
  const page = resolve(shotsDir, `${name}.html`);
  writeFileSync(page, pageHtml(frames));
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send('Page.navigate', { url: pathToFileURL(page).href });
  await sleep(1500);
  await evaluate('document.fonts.ready.then(() => 1)');
  const { data } = await send('Page.captureScreenshot', {
    format: 'webp',
    quality: 90,
  });
  writeFileSync(new URL(`${name}.webp`, outDir), Buffer.from(data, 'base64'));
  console.log(name);
}

chrome.close();
process.exit(0);

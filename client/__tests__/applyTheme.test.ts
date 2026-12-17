import { applyTheme } from '../src/lib/applyTheme';
import type { Theme } from '../src/api/AuthApi';

const LIGHT = '#f4f6fa';
const DARK = '#0b1020';

const head = () => `
  <meta name="theme-color" media="(prefers-color-scheme: light)" content="${LIGHT}">
  <meta name="theme-color" media="(prefers-color-scheme: dark)" content="${DARK}">
  <link rel="icon" href="/icons/favicon-dark-32.png" media="(prefers-color-scheme: dark)">
  <link rel="icon" href="/icons/favicon-light-32.png" media="(prefers-color-scheme: light)">`;

const colours = () =>
  [...document.querySelectorAll('meta[name="theme-color"]')].map((meta) =>
    meta.getAttribute('content'),
  );
const iconMedia = () =>
  [...document.querySelectorAll('link[rel="icon"]')].map((link) =>
    link.getAttribute('media'),
  );
const SYSTEM_ICON_MEDIA = [
  '(prefers-color-scheme: dark)',
  '(prefers-color-scheme: light)',
];

describe('applyTheme', () => {
  beforeEach(() => {
    document.head.innerHTML = head();
    document.documentElement.removeAttribute('data-theme');
  });

  test.each<[Theme, string | undefined, (string | null)[]]>([
    ['dark', 'dark', [DARK, DARK]],
    ['light', 'light', [LIGHT, LIGHT]],
    ['system', undefined, [LIGHT, DARK]],
  ])(
    '%s sets data-theme and the theme-color metas, and leaves the favicons on the OS scheme',
    (theme, attribute, metaColours) => {
      applyTheme('dark');
      applyTheme(theme);

      expect(document.documentElement.dataset.theme).toBe(attribute);
      expect(colours()).toEqual(metaColours);
      expect(iconMedia()).toEqual(SYSTEM_ICON_MEDIA);
    },
  );
});

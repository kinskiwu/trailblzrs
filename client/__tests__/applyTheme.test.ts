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

describe('applyTheme', () => {
  beforeEach(() => {
    document.head.innerHTML = head();
    document.documentElement.removeAttribute('data-theme');
  });

  test.each<[Theme, string | undefined, (string | null)[], (string | null)[]]>([
    ['dark', 'dark', [DARK, DARK], ['all', 'not all']],
    ['light', 'light', [LIGHT, LIGHT], ['not all', 'all']],
    [
      'system',
      undefined,
      [LIGHT, DARK],
      ['(prefers-color-scheme: dark)', '(prefers-color-scheme: light)'],
    ],
  ])(
    '%s sets data-theme, the theme-color metas and the favicons',
    (theme, attribute, metaColours, media) => {
      applyTheme('dark');
      applyTheme(theme);

      expect(document.documentElement.dataset.theme).toBe(attribute);
      expect(colours()).toEqual(metaColours);
      expect(iconMedia()).toEqual(media);
    },
  );
});

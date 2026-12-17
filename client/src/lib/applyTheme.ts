import type { Theme } from '../api/AuthApi';

const THEME_COLOUR = { light: '#f4f6fa', dark: '#0b1020' } as const;
type Scheme = keyof typeof THEME_COLOUR;

const DARK_QUERY = '(prefers-color-scheme: dark)';

// index.html declares each theme-color for one scheme; an explicit theme overrides the media query. Favicons stay on the OS scheme because the tab strip follows the OS.
export const applyTheme = (theme: Theme, doc: Document = document) => {
  const root = doc.documentElement;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;

  const isDarkDeclaration = (media: string | null) => media === DARK_QUERY;

  doc
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((meta) => {
      const declared: Scheme = isDarkDeclaration(meta.getAttribute('media'))
        ? 'dark'
        : 'light';
      meta.content = THEME_COLOUR[theme === 'system' ? declared : theme];
    });
};

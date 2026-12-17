import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');
const PNG_SIZE_OFFSET = 16;

const publicFile = (href: string) =>
  readFileSync(join(ROOT, 'public', href.replace(/^\//, '')));

const pngSize = (png: Buffer) =>
  `${png.readUInt32BE(PNG_SIZE_OFFSET)}x${png.readUInt32BE(PNG_SIZE_OFFSET + 4)}`;

const page = new DOMParser().parseFromString(
  readFileSync(join(ROOT, 'index.html'), 'utf8'),
  'text/html',
);
const manifestIcons = [
  ...readFileSync(join(ROOT, 'vite.config.ts'), 'utf8').matchAll(
    /src: '(icons\/[^']+)',\s*sizes: '(\d+x\d+)'/g,
  ),
].map(([, href, sizes]) => ({ href, sizes }));
const homeLogos = [
  ...readFileSync(join(ROOT, 'src/pages/Explore.tsx'), 'utf8').matchAll(
    /\/icons\/logo-[a-z]+-96\.png/g,
  ),
].map(([href]) => ({ href, sizes: '96x96' }));
const linkedIcons = [
  ...page.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]'),
].map((link) => ({
  href: link.getAttribute('href') ?? '',
  sizes: link.getAttribute('sizes') ?? '180x180',
  media: link.getAttribute('media'),
}));

describe('app icons', () => {
  it.each([...manifestIcons, ...linkedIcons, ...homeLogos])(
    '$href is a PNG of its declared size',
    ({ href, sizes }) => {
      expect(pngSize(publicFile(href))).toBe(sizes);
    },
  );

  it('has one 32 px favicon per colour scheme', () => {
    const faviconMedia = linkedIcons
      .filter(({ sizes }) => sizes === '32x32')
      .map(({ media }) => media)
      .sort();
    expect(faviconMedia).toEqual([
      '(prefers-color-scheme: dark)',
      '(prefers-color-scheme: light)',
    ]);
  });

  it('shows one Home logo per colour scheme', () => {
    expect(homeLogos.map(({ href }) => href).sort()).toEqual([
      '/icons/logo-dark-96.png',
      '/icons/logo-light-96.png',
    ]);
    const home = readFileSync(join(ROOT, 'src/pages/Explore.tsx'), 'utf8');
    expect(home).toMatch(/<img[^>]*src='\/icons\/logo-light-96\.png'/);
    expect(home).toMatch(/<img[^>]*src='\/icons\/logo-dark-96\.png'/);
    const styles = readFileSync(
      join(ROOT, 'src/pages/Explore.module.css'),
      'utf8',
    );
    expect(styles).toMatch(
      /\.logo-light\s*\{\s*display: var\(--logo-light-display\)/,
    );
    expect(styles).toMatch(
      /\.logo-dark\s*\{\s*display: var\(--logo-dark-display\)/,
    );
  });
});

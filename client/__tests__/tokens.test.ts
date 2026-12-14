import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Mode = 'light' | 'dark';
type Declarations = Record<string, string>;
type Rgba = [number, number, number, number];

const BODY_TEXT = 4.5;
const STATE = 3;

const ROLE_OF_ALIAS: Record<string, string> = {
  '--accent': '--action',
  '--accent-ink': '--action-strong',
  '--accent-text': '--action-text',
  '--accent-soft': '--action-soft',
  '--accent-soft-ink': '--on-action-soft',
  '--alert-ink': '--alert-text',
  '--dark': '--inverse-bg',
  '--on-dark': '--on-inverse',
  '--on-dark-muted': '--on-inverse-muted',
  '--selected-ink': '--on-selected',
  '--selected-ink-muted': '--on-selected-muted',
  '--ink': '--primary-text',
  '--ink-2': '--secondary-text',
  '--muted': '--muted-text',
};

const PAIRS: [foreground: string, background: string, minimum: number][] = [
  ['--primary-text', '--bg', BODY_TEXT],
  ['--primary-text', '--surface', BODY_TEXT],
  ['--secondary-text', '--bg', BODY_TEXT],
  ['--secondary-text', '--surface', BODY_TEXT],
  ['--muted-text', '--bg', BODY_TEXT],
  ['--muted-text', '--surface', BODY_TEXT],
  ['--action-text', '--bg', BODY_TEXT],
  ['--action-text', '--surface', BODY_TEXT],
  ['--on-action-strong', '--action-strong', BODY_TEXT],
  ['--on-action-soft', '--action-soft', BODY_TEXT],
  ['--alert-text', '--surface', BODY_TEXT],
  ['--alert-text', '--alert-soft', BODY_TEXT],
  ['--on-inverse', '--inverse-bg', BODY_TEXT],
  ['--on-inverse-muted', '--inverse-bg', BODY_TEXT],
  ['--on-selected', '--selected-bg', BODY_TEXT],
  ['--on-selected-muted', '--selected-bg', BODY_TEXT],
  ['--selected-bg', '--bg', STATE],
  ['--selected-bg', '--surface', STATE],
  ['--selected-bg', '--track', STATE],
];

const MODES: Mode[] = ['light', 'dark'];

const stylesheet = readFileSync(
  join(process.cwd(), 'src/styles/tokens.css'),
  'utf8',
).replace(/\/\*[\s\S]*?\*\//g, '');

const [lightBlock, darkBlock] = stylesheet.split(
  '@media (prefers-color-scheme: dark)',
);

const declarationsIn = (block: string): Declarations =>
  Object.fromEntries(
    [...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [
      name,
      value.trim(),
    ]),
  );

const lightDeclarations = declarationsIn(lightBlock);
const darkOverrides = declarationsIn(darkBlock);

const declarationsFor = (mode: Mode): Declarations =>
  mode === 'light'
    ? lightDeclarations
    : { ...lightDeclarations, ...darkOverrides };

const resolve = (name: string, mode: Mode): string => {
  const value = declarationsFor(mode)[name];
  if (value === undefined) throw new Error(`${name} is not declared`);

  const reference = value.match(/^var\((--[\w-]+)\)$/);
  return reference ? resolve(reference[1], mode) : value;
};

const parseColor = (value: string): Rgba => {
  const hex = value.match(/^#([\da-f]{3}|[\da-f]{6})$/i);
  if (hex) {
    const pairs =
      hex[1].length === 3
        ? [...hex[1]].map((digit) => digit + digit)
        : (hex[1].match(/../g) ?? []);
    const [r, g, b] = pairs.map((pair) => parseInt(pair, 16));
    return [r, g, b, 1];
  }

  const rgb = value.match(/^rgb\((\d+) (\d+) (\d+)(?: \/ (\d+)%)?\)$/);
  if (!rgb) throw new Error(`cannot parse colour ${value}`);

  const [r, g, b] = rgb.slice(1, 4).map(Number);
  return [r, g, b, rgb[4] === undefined ? 1 : Number(rgb[4]) / 100];
};

const composite = ([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba => [
  r * a + br * (1 - a),
  g * a + bg * (1 - a),
  b * a + bb * (1 - a),
  1,
];

// WCAG 2.2 relative luminance: https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
const luminance = ([r, g, b]: Rgba) => {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};

const contrast = (foreground: string, background: string, mode: Mode) => {
  const back = parseColor(resolve(background, mode));
  const front = composite(parseColor(resolve(foreground, mode)), back);
  const [lighter, darker] = [luminance(front), luminance(back)].sort(
    (x, y) => y - x,
  );
  return (lighter + 0.05) / (darker + 0.05);
};

describe('tokens.css', () => {
  test.each(
    MODES.flatMap((mode) => PAIRS.map((pair) => [...pair, mode] as const)),
  )(
    '%s on %s meets %s:1 in %s mode',
    (foreground, background, minimum, mode) => {
      expect(contrast(foreground, background, mode)).toBeGreaterThanOrEqual(
        minimum,
      );
    },
  );

  test.each(
    MODES.flatMap((mode) =>
      Object.entries(ROLE_OF_ALIAS).map(
        ([alias, role]) => [alias, role, mode] as const,
      ),
    ),
  )('alias %s resolves to %s in %s mode', (alias, role, mode) => {
    expect(lightDeclarations[alias]).toBe(`var(${role})`);
    expect(resolve(alias, mode)).toBe(resolve(role, mode));
  });

  test('dark mode overrides role tokens only', () => {
    const aliasesInDark = Object.keys(darkOverrides).filter(
      (name) => name in ROLE_OF_ALIAS,
    );
    expect(aliasesInDark).toEqual([]);
  });
});

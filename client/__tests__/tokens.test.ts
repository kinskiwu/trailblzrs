import { AVATAR_COLOUR_COUNT } from '../src/lib/avatarColour';
import { readFileSync, readdirSync } from 'node:fs';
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
  ['--on-action', '--action', BODY_TEXT],
  ['--action-text', '--track', STATE],
  ['--on-pick', '--pick', BODY_TEXT],
  ['--pick-text', '--bg', BODY_TEXT],
  ['--pick-text', '--surface', BODY_TEXT],
  ['--on-highlight', '--highlight', BODY_TEXT],
  ['--highlight', '--inverse-bg', STATE],
  ['--on-disabled', '--disabled-bg', BODY_TEXT],
];

const MODES: Mode[] = ['light', 'dark'];

const AVATAR_COLOURS = AVATAR_COLOUR_COUNT;
const AVATAR_INDEXES = Array.from({ length: AVATAR_COLOURS }, (_, i) => i);

const stylesheet = readFileSync(
  join(process.cwd(), 'src/styles/tokens.css'),
  'utf8',
).replace(/\/\*[\s\S]*?\*\//g, '');

const blockOf = (selector: string): string => {
  const start = stylesheet.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`${selector} is not declared`);
  return stylesheet.slice(start, stylesheet.indexOf('}', start));
};

const lightBlock = blockOf(':root');
const darkBlock = blockOf(":root:not([data-theme='light'])");
const chosenDarkBlock = blockOf(":root[data-theme='dark']");

const declarationsIn = (block: string): Declarations =>
  Object.fromEntries(
    [...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [
      name,
      value.trim(),
    ]),
  );

const lightDeclarations = declarationsIn(lightBlock);
const darkOverrides = declarationsIn(darkBlock);
const chosenDarkOverrides = declarationsIn(chosenDarkBlock);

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

const colourToken = (
  css: string,
  selector: string,
  property: string,
): string | undefined =>
  css.match(
    new RegExp(
      `${selector}\\s*\\{[^}]*?${property}:[^;}]*var\\((--[\\w-]+)\\)`,
    ),
  )?.[1];

const sourceOf = (file: string) =>
  readFileSync(join(process.cwd(), 'src', file), 'utf8');

describe('tokens.css', () => {
  test.each(MODES)('the tab bar focus ring meets 3:1 in %s mode', (mode) => {
    const tabBar = sourceOf('components/TabBar.module.css');
    const ring =
      colourToken(tabBar, '\\.tab:focus-visible', 'outline(?:-color)?') ??
      colourToken(
        sourceOf('styles/base.css'),
        ':focus-visible',
        'outline(?:-color)?',
      );
    const bar = colourToken(tabBar, '\\.bar', 'background');

    expect(contrast(ring!, bar!, mode)).toBeGreaterThanOrEqual(STATE);
  });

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
      AVATAR_INDEXES.map((index) => [index, mode] as const),
    ),
  )('avatar colour %s has 4.5:1 initial contrast in %s mode', (index, mode) => {
    expect(
      contrast(`--on-avatar-${index}`, `--avatar-${index}`, mode),
    ).toBeGreaterThanOrEqual(BODY_TEXT);
  });

  test('each avatar colour has its own dark value', () => {
    const declared = Object.keys(darkOverrides).filter((name) =>
      /^--(on-)?avatar-\d+$/.test(name),
    );
    expect(declared).toHaveLength(AVATAR_COLOURS * 2);
  });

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

  test('the global bottom clearance leaves out the tray and chip', () => {
    const clearance = lightDeclarations['--bar-clearance-bottom'];
    expect(clearance).toContain('var(--tray-extra, 0px)');
    expect(clearance).not.toContain('var(--chip-height)');
  });

  test('the tray and chip clearance applies only where the trip tray shows', () => {
    const base = readFileSync(
      join(process.cwd(), 'src/styles/base.css'),
      'utf8',
    );
    const rule = base.match(/:root:has\(\[data-trip-tray\]\)\s*\{([^}]*)\}/);
    expect(rule?.[1]).toContain('--tray-extra:');
    expect(rule?.[1]).toContain('var(--tray-height)');
    expect(rule?.[1]).toContain('var(--chip-height)');
  });

  test('the desktop bar lift is zeroed in tokens.css, which an unlayered rule would otherwise override', () => {
    const tokens = readFileSync(
      join(process.cwd(), 'src/styles/tokens.css'),
      'utf8',
    );
    const desktop = tokens.match(
      /@media \(width >= 1024px\)\s*\{\s*:root\s*\{([^}]*)\}/,
    );
    expect(desktop?.[1]).toMatch(/--bar-lift:\s*0px/);
  });

  test('choosing Dark overrides the same tokens as the system dark scheme', () => {
    expect(chosenDarkOverrides).toEqual(darkOverrides);
  });

  test('dark mode overrides role tokens only', () => {
    const aliasesInDark = Object.keys(darkOverrides).filter(
      (name) => name in ROLE_OF_ALIAS,
    );
    expect(aliasesInDark).toEqual([]);
  });

  test('the disabled docked action on the trip page fills solid', () => {
    const css = sourceOf('pages/EditTrip.module.css');
    const rule = css.match(/\.cta:disabled\s*\{([^}]*)\}/);
    expect(rule?.[1]).toContain('background: var(--disabled-bg)');
    expect(rule?.[1]).toContain('color: var(--on-disabled)');
    expect(rule?.[1]).not.toContain('opacity');
  });

  test.each(MODES)('theme-color for %s mode matches --bg', (mode) => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
    const metas = [
      ...html.matchAll(
        /name="theme-color"\s+media="\(prefers-color-scheme: (\w+)\)"\s+content="(#[\da-f]{6})"/g,
      ),
    ];
    const metaColor = metas.find(([, metaMode]) => metaMode === mode)?.[2];
    expect(metaColor).toBe(resolve('--bg', mode));

    const config = readFileSync(join(process.cwd(), 'vite.config.ts'), 'utf8');
    const themeColor = config.match(/THEME_COLOR = '(#[\da-f]{6})'/)?.[1];
    expect(themeColor).toBe(resolve('--bg', 'light'));
  });

  test.each([
    ['--palette-*', /var\(--palette-/],
    [
      'the 500 and 600 weights',
      /--weight-(medium|semibold)|font-weight:\s*[56]00/,
    ],
    ['the 500 and 600 font files', /plus-jakarta-sans\/[56]00/],
    [
      '--accent on a slider thumb or fill',
      /\.slider::[\w-]+\s*\{[^}]*var\(--accent\)/,
    ],
    [
      'an --accent colour on a picked-park rule',
      /\.(picked|picked-dot|on|order)\s*\{[^}]*var\(--accent[\w-]*\)/,
    ],
  ])('no file outside tokens.css uses %s', (_name, pattern) => {
    const offenders = readdirSync(join(process.cwd(), 'src'), {
      recursive: true,
      encoding: 'utf8',
    })
      .filter((file) => /\.(css|tsx?)$/.test(file))
      .filter((file) => file !== join('styles', 'tokens.css'))
      .filter((file) =>
        pattern.test(readFileSync(join(process.cwd(), 'src', file), 'utf8')),
      );
    expect(offenders).toEqual([]);
  });
});

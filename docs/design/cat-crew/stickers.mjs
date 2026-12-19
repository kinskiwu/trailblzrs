// Cat crew art parts. 160x160 art space, drawn on a -12..172 viewBox.
const OUT = '#1d2230';
const CREAM = '#fffaf0';
const NOSE = '#e98a92';
const MIRROR = 'matrix(-1 0 0 1 160 0)';

const s = (w = 4) =>
  `stroke="${OUT}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const line = (d, w = 4, color = OUT) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const glyph = (d, color, w = 5) => line(d, w + 5) + line(d, w, color);
const mirrored = (svg) => svg + `<g transform="${MIRROR}">${svg}</g>`;
const around = (x, y, k) =>
  `translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})`;

// Per-cat geometry. Eyes are given for the viewer's left eye and mirrored.
const EAR = 'M32 90 C30 74 34 58 40 50 Q44 46 49 49 C58 55 64 60 70 66 Z';
const EAR_IN = 'M39 80 C38 70 41 61 45 56 C52 60 57 64 62 68 Z';
const MOCHI =
  'M26 100 C26 74 48 62 80 62 C112 62 134 74 134 100 C134 122 112 134 80 134 C48 134 26 122 26 100 Z';
const CHUBBY = 'M40 124 C30 152 44 162 80 162 C116 162 130 152 120 124 Z';
const stripes = (c, ds, w = 5) => ds.map((d) => line(d, w, c.stripe)).join('');

export const CATS = {
  // Grey tabby, chubby up top, buff muzzle, pink nose, big round green eyes.
  tamagotchi: {
    fur: '#a6a8ac',
    stripe: '#5a5d63',
    muzzle: '#eadcc3',
    paw: '#b6b8bb',
    iris: '#9fcf7c',
    nose: '#e0959a',
    collar: '#2f5be8',
    head: MOCHI,
    body: CHUBBY,
    ear: EAR,
    earIn: EAR_IN,
    eye: { c: [56, 100], round: [13, 13.5] },
    browY: 2,
    marks: (c) =>
      stripes(c, [
        'M72 68 L73 78',
        'M80 66 L80 79',
        'M88 68 L87 78',
        'M28 96 L38 98',
        'M132 96 L122 98',
      ]) +
      `<path d="M62 116 C62 108 71 106 80 109 C89 106 98 108 98 116 C98 125 90 131 80 131 C70 131 62 125 62 116 Z" fill="${c.muzzle}"/>`,
  },
  // Brown tabby, white chin, chest and socks, pale rim around sparkly yellow eyes.
  nami: {
    fur: '#9a6b3e',
    stripe: '#3f2a18',
    muzzle: '#f4efe6',
    paw: '#f4efe6',
    iris: '#f2cf3a',
    nose: '#e3949a',
    collar: '#e2457f',
    liner: true,
    sparkle: true,
    head: 'M28 98 C28 72 50 62 80 62 C110 62 132 72 132 98 C132 120 108 133 80 134 C52 133 28 120 28 98 Z',
    body: CHUBBY,
    ear: 'M32 88 C30 70 33 52 39 43 Q43 39 48 42 C58 50 65 57 71 64 Z',
    earIn: 'M39 78 C38 66 40 56 44 50 C52 55 58 60 63 66 Z',
    eye: { c: [57, 99], round: [11.5, 12.5] },
    browY: 2,
    marks: (c) =>
      stripes(
        c,
        [
          'M73 68 L74 77',
          'M80 66 L80 78',
          'M87 68 L86 77',
          'M30 98 L39 99',
          'M130 98 L121 99',
        ],
        4.5,
      ) +
      `<path d="M66 121 C70 117 90 117 94 121 C92 129 86 133 80 133 C74 133 68 129 66 121 Z" fill="${c.muzzle}"/>`,
  },
  // Black longhair tuxedo: ruff, ear tufts, all-black head, white upper lip, chin split under the mouth, pointy yellow eyes, clipped left ear.
  maki: {
    fur: '#2e2f38',
    muzzle: '#f5f2ea',
    paw: '#f5f2ea',
    iris: '#eec23a',
    nose: '#24252c',
    collar: '#d93b3b',
    head: 'M23 98 C23 70 47 58 80 58 C113 58 137 70 137 98 C137 124 113 136 80 136 C47 136 23 124 23 98 Z',
    body: 'M33 120 C20 154 40 166 80 166 C120 166 140 154 127 120 Z',
    ear: EAR,
    earIn: EAR_IN,
    earClipped: 'M32 90 C30 74 33 61 37 55 L47 49 C57 55 64 60 70 66 Z',
    eye: {
      inner: [68, 102],
      outer: [44, 98],
      top: [55, 84],
      bottom: [57, 115],
      c: [56, 100],
      lid: 3,
    },
    browY: 8,
    marks: (c) =>
      `<path d="M60 116 C62 110 71 109 80 112 C89 109 98 110 100 116 C98 121 90 122 80 120 C70 122 62 121 60 116 Z" fill="${c.muzzle}"/>` +
      `<path d="M60 119 C67 122 74 122 80 121 L80 137 C68 137 60 130 60 119 Z" fill="${c.muzzle}"/>`,
  },
};

const ears = (name, c) => {
  const inner =
    `<path d="${c.earIn}" fill="#f7d9c4"/>` +
    (name === 'maki'
      ? line('M44 72 L40 62 M49 70 L47 60', 2.2, '#f5f2ea')
      : '');
  const ear = (d) =>
    `<path d="${d}" fill="${c.fur}" stroke="${OUT}" stroke-width="4" stroke-linejoin="${d === c.earClipped ? 'miter' : 'round'}" stroke-miterlimit="8"/>` +
    inner;
  // Her left ear is on the viewer's right.
  return (
    ear(c.ear) + `<g transform="${MIRROR}">${ear(c.earClipped ?? c.ear)}</g>`
  );
};

const ruff = (c) =>
  mirrored(
    `<path d="M29 98 Q15 96 7 103 Q18 108 22 112 Q11 117 8 124 Q21 126 27 128 Q21 133 24 139 Q40 141 54 136 Z" fill="${c.fur}" ${s()}/>`,
  );

const almond = ({ inner: i, outer: o, top: t, bottom: b, round, c }) =>
  round
    ? `M${c[0] - round[0]} ${c[1]} A${round[0]} ${round[1]} 0 1 1 ${c[0] + round[0]} ${c[1]} A${round[0]} ${round[1]} 0 1 1 ${c[0] - round[0]} ${c[1]} Z`
    : `M${i[0]} ${i[1]} Q${t[0]} ${t[1]} ${o[0]} ${o[1]} Q${b[0]} ${b[1]} ${i[0]} ${i[1]} Z`;

// kind: open | closed | happy. Drawn as the viewer's left eye.
const eyeSvg = (id, c, kind) => {
  const e = c.eye;
  const [i, o] = e.round
    ? [
        [e.c[0] + e.round[0], e.c[1]],
        [e.c[0] - e.round[0], e.c[1]],
      ]
    : [e.inner, e.outer];
  if (kind === 'closed')
    return line(`M${i[0]} ${i[1]} Q${e.c[0]} ${e.c[1] + 7} ${o[0]} ${o[1]}`, 4);
  if (kind === 'happy')
    return line(
      `M${i[0]} ${i[1] + 2} Q${e.c[0]} ${e.c[1] - 8} ${o[0]} ${o[1] + 2}`,
      4,
    );
  const d = almond(e);
  return (
    (c.liner
      ? `<path d="${d}" fill="none" stroke="#f4efe6" stroke-width="8" stroke-linejoin="round"/>`
      : '') +
    `<path d="${d}" fill="${c.iris}"/>` +
    `<g clip-path="url(#${id}-e)"><ellipse cx="${e.c[0]}" cy="${e.c[1] + 1}" rx="${e.round ? 6.5 : 4.5}" ry="${e.round ? 7.5 : 7}" fill="${OUT}"/>` +
    `<circle cx="${e.c[0] + 3.5}" cy="${e.c[1] - 3.5}" r="3.6" fill="#fff"/><circle cx="${e.c[0] - 3}" cy="${e.c[1] + 4}" r="1.6" fill="#fff"/>` +
    (c.sparkle
      ? `<path d="M${e.c[0] + 7} ${e.c[1] + 1} l1 2.2 2.2 1 -2.2 1 -1 2.2 -1 -2.2 -2.2 -1 2.2 -1 Z" fill="#fff"/>`
      : '') +
    '</g>' +
    `<path d="${d}" fill="none" ${s(2.6)}/>` +
    (e.lid
      ? line(`M${i[0]} ${i[1]} Q${e.top[0]} ${e.top[1]} ${o[0]} ${o[1]}`, e.lid)
      : '')
  );
};

const MOUTHS = {
  w: line(
    'M80 111.5 Q80 116 76 116 Q72.5 116 72 113 M80 111.5 Q80 116 84 116 Q87.5 116 88 113',
    2.6,
  ),
  flat: line('M80 111.5 L80 114 M76 116.5 L84 116.5', 2.6),
  smirk: line(
    'M80 111.5 Q80 116 76 116 Q72.5 116 72 113 M80 111.5 Q81 116 85 115 Q88 114 89.5 111',
    2.6,
  ),
  blep:
    `<path d="M77.5 115 Q77 123 80 123 Q83 123 82.5 115 Z" fill="#ea8796" ${s(2.2)}/>` +
    line(
      'M80 111.5 Q80 116 76 116 Q72.5 116 72 113 M80 111.5 Q80 116 84 116 Q87.5 116 88 113',
      2.6,
    ),
  sleep: line('M77.5 114 Q80 116.5 82.5 114', 2.4),
};

const brows = {
  worried: line('M50 82 L66 77', 3.2) + line('M110 82 L94 77', 3.2),
  arch: line('M90 74 Q99 69 108 74', 3.2),
};

/** A cat head. face = { eyes, mouth, brows?, scaleR? } */
export const head = (name, id, face) => {
  const c = CATS[name];
  const [ex, ey] = c.eye.c;
  const eyeL = eyeSvg(id, c, face.eyes);
  return (
    (name === 'maki' ? ruff(c) : '') +
    ears(name, c) +
    `<path d="${c.head}" fill="${c.fur}"/>` +
    `<g clip-path="url(#${id}-h)">${c.marks(c)}</g>` +
    `<path d="${c.head}" fill="none" ${s(4.5)}/>` +
    `<g class="blinkL">${eyeL}</g>` +
    `<g class="blinkR"><g transform="${around(160 - ex, ey, face.scaleR ?? 1)}"><g transform="${MIRROR}">${eyeL}</g></g></g>` +
    (face.brows
      ? `<g transform="translate(0 ${c.browY})">${brows[face.brows]}</g>`
      : '') +
    `<ellipse cx="38" cy="114" rx="7" ry="4" fill="#f59aa6" opacity=".55"/><ellipse cx="122" cy="114" rx="7" ry="4" fill="#f59aa6" opacity=".55"/>` +
    `<path d="M77 108 L83 108 L80 111.5 Z" fill="${c.nose}" ${s(2.2)}/>${MOUTHS[face.mouth]}` +
    `<g opacity=".7">${mirrored(line('M31 110 L16 107 M31 115 L17 118', 2))}</g>`
  );
};
export const eyeCenter = (name, side) => {
  const [x, y] = CATS[name].eye.c;
  return side === 'L' ? [x, y] : [160 - x, y];
};
export const headDefs = (id, name) =>
  `<clipPath id="${id}-h"><path d="${CATS[name].head}"/></clipPath><clipPath id="${id}-e"><path d="${almond(CATS[name].eye)}"/></clipPath>`;

export const body = (name) => {
  const c = CATS[name];
  const stripes = c.stripe
    ? line('M54 140 L64 142 M106 140 L96 142', 4, c.stripe)
    : '';
  return (
    `<path d="${c.body ?? 'M48 126 C40 150 48 160 80 160 C112 160 120 150 112 126 Z'}" fill="${c.fur}" ${s()}/>` +
    `<path d="M56 128 Q80 180 104 128 Z" fill="${c.muzzle}"/>` +
    stripes
  );
};
export const collar = (name) =>
  `<path d="M50 130 Q80 147 110 130 L110 138 Q80 155 50 138 Z" fill="${CATS[name].collar}" ${s(3)}/>`;
export const tag = (x = 80, y = 151) =>
  `<circle cx="${x}" cy="${y}" r="6" fill="#d6dce4" ${s(2.5)}/>`;
export const paw = (name, x, y, r = 0) =>
  `<g transform="rotate(${r} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="11" ry="8.5" fill="${CATS[name].paw}" ${s(3)}/>` +
  line(
    `M${x - 3.5} ${y + 3} L${x - 3.5} ${y + 7} M${x + 3.5} ${y + 3} L${x + 3.5} ${y + 7}`,
    2.2,
  ) +
  '</g>';

export const OUTLINE = OUT;
export const PALETTE = {
  cobalt: '#2747f5',
  orange: '#ff6b2c',
  mint: '#7be3c3',
  cream: CREAM,
  ink: OUT,
};
export const pin = (x, y, rot = 0, color = PALETTE.orange, scale = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})"><path d="M0 0 C-8 -9 -10 -14 -10 -19 A10 10 0 1 1 10 -19 C10 -14 8 -9 0 0 Z" fill="${color}" ${s(3.5)}/><circle cx="0" cy="-19" r="3.8" fill="${CREAM}" ${s(2.5)}/></g>`;

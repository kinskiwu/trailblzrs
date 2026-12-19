import {
  head,
  headDefs,
  body,
  collar,
  tag,
  paw,
  glyph,
  pin,
  eyeCenter,
  PALETTE as P,
  OUTLINE as OUT,
} from './stickers.mjs';

const st = (w = 4) =>
  `stroke="${OUT}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const g = (cls, inner) => `<g class="${cls}">${inner}</g>`;
const qmark = (x, y, color) =>
  `<g transform="translate(${x} ${y})">${glyph('M-7 -7 Q-7 -16 1 -16 Q9 -16 9 -8 Q9 -2 2 1 L2 5', color, 5)}<circle cx="2" cy="13" r="3.6" fill="${color}" ${st(3)}/></g>`;
const zee = (x, y, k) =>
  `<g transform="translate(${x} ${y}) scale(${k})">${glyph('M-7 -7 L7 -7 L-7 7 L7 7', P.cobalt, 4.5)}</g>`;
const at = (x, y) => `transform-origin:${x}px ${y}px`;
const kf = (name, frames) => `@keyframes ${name}{${frames}}`;
const blink = (cat, dur) => {
  const [lx, ly] = eyeCenter(cat, 'L'),
    [rx, ry] = eyeCenter(cat, 'R');
  return (
    kf('blink', '0%,90%,100%{transform:scaleY(1)}94%{transform:scaleY(.12)}') +
    `.blinkL{${at(lx, ly)};animation:blink ${dur}s infinite}.blinkR{${at(rx, ry)};animation:blink ${dur}s infinite}`
  );
};

export const STICKERS = [
  {
    id: 'lost',
    cat: 'tamagotchi',
    title: 'Turns the map around',
    loop: '4 s loop',
    art: (id) =>
      body('tamagotchi') +
      collar('tamagotchi') +
      tag() +
      g(
        'head',
        `<g transform="rotate(-8 80 96)">${head('tamagotchi', id, { eyes: 'open', brows: 'worried', mouth: 'blep' })}</g>`,
      ) +
      g(
        'map',
        `<g transform="translate(80 140) rotate(7)">
        <path d="M-46 -20 L-15 -16 L16 -20 L46 -16 L46 22 L16 18 L-15 22 L-46 18 Z" fill="#fbf1dc" ${st(3.5)}/>
        <path d="M-15 -16 L16 -20 L16 18 L-15 22 Z" fill="#efdfbd"/>
        <path d="M-15 -16 L-15 22 M16 -20 L16 18" ${st(2.5)} fill="none"/>
        <ellipse cx="29" cy="6" rx="10" ry="6" fill="${P.mint}"/>
        <path d="M-37 -12 L-23 -12 L-30 2 Z" fill="#6fae7a" ${st(2)}/>
        <path d="M-36 12 Q-20 -6 -2 4 T 30 -8" fill="none" stroke="${P.cobalt}" stroke-width="3" stroke-dasharray="5 4" stroke-linecap="round"/>
        ${pin(4, -12, 180, P.orange, 0.62)}
      </g>`,
      ) +
      paw('tamagotchi', 40, 122, -20) +
      paw('tamagotchi', 120, 128, 20) +
      g('q', qmark(140, 40, P.orange)),
    css:
      kf(
        'map',
        '0%,30%{transform:rotate(0)}50%,80%{transform:rotate(180deg)}100%{transform:rotate(360deg)}',
      ) +
      kf(
        'q',
        '0%,35%{opacity:1;transform:scale(1)}45%,85%{opacity:0;transform:scale(.6)}95%,100%{opacity:1;transform:scale(1)}',
      ) +
      kf(
        'head',
        '0%,30%,100%{transform:rotate(0)}50%,80%{transform:rotate(10deg)}',
      ) +
      `.map{${at(80, 140)};animation:map 4s ease-in-out infinite}.q{${at(141, 44)};animation:q 4s ease-in-out infinite}.head{${at(80, 128)};animation:head 4s ease-in-out infinite}` +
      blink('tamagotchi', 4),
  },
  {
    id: 'asleep',
    cat: 'maki',
    title: 'Tail flicks, Zs drift up',
    loop: '3 s loop',
    art: (id) =>
      `<rect x="4" y="138" width="152" height="26" rx="8" fill="${P.orange}" ${st(4)}/>` +
      `<path d="M8 151 L20 144 L32 151 L44 144 L56 151 L68 144 L80 151 L92 144 L104 151 L116 144 L128 151 L140 144 L152 151" fill="none" stroke="#fbf1dc" stroke-width="3.5" stroke-linejoin="round"/>` +
      g('tail', glyph('M138 146 C158 140 158 114 142 108', '#2e2f38', 9)) +
      g(
        'breathe',
        `<path d="M18 150 C14 112 48 100 80 102 C116 100 146 112 142 150 Z" fill="#2e2f38" ${st()}/>` +
          `<g transform="translate(0 12)">${collar('maki')}${head('maki', id, { eyes: 'closed', mouth: 'sleep' })}</g>`,
      ) +
      paw('maki', 58, 150) +
      paw('maki', 102, 150) +
      g('z1', zee(122, 44, 1)) +
      g('z2', zee(142, 22, 0.7)),
    css:
      kf(
        'tail',
        '0%,100%{transform:rotate(0)}35%{transform:rotate(-16deg)}50%{transform:rotate(6deg)}65%{transform:rotate(0)}',
      ) +
      kf(
        'z1',
        '0%{opacity:0;transform:translate(-4px,10px)}25%,70%{opacity:1}100%{opacity:0;transform:translate(4px,-10px)}',
      ) +
      kf(
        'z2',
        '0%,30%{opacity:0;transform:translate(-4px,10px)}55%,85%{opacity:1}100%{opacity:0;transform:translate(3px,-6px)}',
      ) +
      kf(
        'breathe',
        '0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.025)}',
      ) +
      `.tail{${at(138, 146)};animation:tail 3s ease-in-out infinite}.z1{animation:z1 3s linear infinite}.z2{animation:z2 3s linear infinite}.breathe{${at(80, 150)};animation:breathe 3s ease-in-out infinite}`,
  },
  {
    id: 'fixing',
    cat: 'maki',
    title: 'Works the wrench',
    loop: '2.4 s loop',
    art: (id) =>
      body('maki') +
      collar('maki') +
      tag() +
      head('maki', id, { eyes: 'open', brows: 'arch', mouth: 'smirk' }) +
      g(
        'puff',
        `<path d="M2 40 A9 9 0 0 1 8 24 A11 11 0 0 1 28 21 A9 9 0 0 1 34 38 Q18 44 2 40 Z" fill="#d6dce4" ${st(3.5)}/>`,
      ) +
      g('spark', glyph('M38 14 L44 8 M40 24 L48 22', P.orange, 3)) +
      paw('maki', 50, 142, 10) +
      g(
        'wrench',
        `<g transform="translate(120 128) rotate(32)">
        <rect x="-5" y="-40" width="10" height="46" rx="5" fill="#c3cad8" ${st(3.5)}/>
        <path d="M-5 -55.8 L-5 -46 L5 -46 L5 -55.8 A11 11 0 1 1 -5 -55.8 Z" fill="#c3cad8" ${st(3.5)}/>
      </g>` + paw('maki', 120, 128, -10),
      ),
    css:
      kf(
        'wrench',
        '0%,100%{transform:rotate(0)}20%{transform:rotate(-22deg)}35%{transform:rotate(4deg)}50%{transform:rotate(-16deg)}65%{transform:rotate(0)}',
      ) +
      kf(
        'puff',
        '0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.12);opacity:.75}',
      ) +
      kf('spark', '0%,15%,40%,100%{opacity:0}20%,35%{opacity:1}') +
      `.wrench{${at(120, 130)};animation:wrench 2.4s ease-in-out infinite}.puff{${at(18, 34)};animation:puff 2.4s ease-in-out infinite}.spark{animation:spark 2.4s linear infinite}` +
      blink('maki', 2.4),
  },
  {
    id: 'unplugged',
    cat: 'tamagotchi',
    title: 'Bats the loose plug',
    loop: '2.4 s loop',
    art: (id) =>
      body('tamagotchi') +
      collar('tamagotchi') +
      tag() +
      head('tamagotchi', id, { eyes: 'open', mouth: 'flat' }) +
      glyph(
        'M142 102 C154 132 120 150 96 146 C70 142 46 156 40 140 C34 124 58 118 62 132 C66 146 36 162 6 150',
        P.cobalt,
        6,
      ) +
      g(
        'plug',
        `<g transform="translate(142 90) rotate(22)">
        ${glyph('M-4 -10 L-4 -19 M4 -10 L4 -19', '#c3cad8', 3.5)}
        <rect x="-10" y="-11" width="20" height="21" rx="5" fill="${P.cobalt}" ${st(3.5)}/>
      </g>`,
      ) +
      g(
        'spark',
        glyph('M154 64 L160 58 M158 76 L165 76 M144 60 L144 52', P.orange, 3),
      ) +
      g('bat', paw('tamagotchi', 132, 106, -20)),
    css:
      kf(
        'plug',
        '0%,100%{transform:rotate(0)}15%{transform:rotate(-16deg)}30%{transform:rotate(9deg)}45%{transform:rotate(-6deg)}60%{transform:rotate(0)}',
      ) +
      kf(
        'bat',
        '0%,100%{transform:translate(0,0)}10%{transform:translate(-4px,-6px)}18%{transform:translate(3px,2px)}30%{transform:translate(0,0)}',
      ) +
      kf('spark', '0%,14%,34%,100%{opacity:0}18%,30%{opacity:1}') +
      `.plug{${at(142, 100)};animation:plug 2.4s ease-in-out infinite}.bat{animation:bat 2.4s ease-in-out infinite}.spark{animation:spark 2.4s linear infinite}` +
      blink('tamagotchi', 2.4),
  },
  {
    id: 'hug',
    cat: 'nami',
    title: 'Squeezes an empty heart',
    loop: '2.4 s loop',
    art: (id) =>
      body('nami') +
      collar('nami') +
      g('nuzzle', head('nami', id, { eyes: 'closed', mouth: 'w' })) +
      g(
        'heart',
        `<path d="M80 162 C50 144 40 128 47 114 C54 100 72 101 80 114 C88 101 106 100 113 114 C120 128 110 144 80 162 Z" fill="#fff4ec" ${st(4)}/>` +
          `<path d="M80 152 C58 139 52 128 57 119 C62 110 74 111 80 121 C86 111 98 110 103 119 C108 128 102 139 80 152 Z" fill="none" stroke="${P.orange}" stroke-width="4" stroke-linejoin="round"/>` +
          paw('nami', 46, 128, 40) +
          paw('nami', 114, 128, -40),
      ),
    css:
      kf(
        'heart',
        '0%,40%,100%{transform:scale(1)}10%{transform:scale(1.08)}20%{transform:scale(1)}30%{transform:scale(1.05)}',
      ) +
      kf('nuzzle', '0%,100%{transform:rotate(0)}50%{transform:rotate(5deg)}') +
      `.heart{${at(80, 134)};animation:heart 2.4s ease-in-out infinite}.nuzzle{${at(80, 128)};animation:nuzzle 2.4s ease-in-out infinite}`,
  },
  {
    id: 'driver',
    cat: 'tamagotchi',
    title: 'Steers, waiting for a destination',
    loop: '3.2 s loop',
    art: (id) =>
      body('tamagotchi') +
      collar('tamagotchi') +
      g('head', head('tamagotchi', id, { eyes: 'open', mouth: 'w' })) +
      g(
        'wheel',
        `<circle cx="80" cy="152" r="22" fill="none" stroke="${OUT}" stroke-width="10"/>` +
          `<circle cx="80" cy="152" r="22" fill="none" stroke="#6b7488" stroke-width="5"/>` +
          glyph('M60 152 L73 152 M100 152 L87 152', '#6b7488', 4) +
          `<circle cx="80" cy="152" r="7" fill="${P.cobalt}" ${st(3.5)}/>` +
          paw('tamagotchi', 58, 134, -25) +
          paw('tamagotchi', 102, 134, 25),
      ) +
      g(
        'route',
        `<path d="M132 74 Q144 66 140 52" fill="none" stroke="${P.cobalt}" stroke-width="3" stroke-dasharray="4 4" stroke-linecap="round"/>`,
      ) +
      g('pin', pin(146, 44, 8, P.orange, 0.85)),
    css:
      kf(
        'wheel',
        '0%,50%,100%{transform:rotate(0)}25%{transform:rotate(-20deg)}75%{transform:rotate(20deg)}',
      ) +
      kf(
        'head',
        '0%,50%,100%{transform:rotate(0)}25%{transform:rotate(-4deg)}75%{transform:rotate(4deg)}',
      ) +
      kf('route', 'to{stroke-dashoffset:-16}') +
      kf(
        'pin',
        '0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}',
      ) +
      `.wheel{${at(80, 152)};animation:wheel 3.2s ease-in-out infinite}.head{${at(80, 130)};animation:head 3.2s ease-in-out infinite}.route path{animation:route .8s linear infinite}.pin{animation:pin 1.6s ease-in-out infinite}` +
      blink('tamagotchi', 3.2),
  },
  {
    id: 'search',
    cat: 'nami',
    title: 'Scans with a magnifier',
    loop: '3 s loop',
    art: (id) =>
      body('nami') +
      collar('nami') +
      tag() +
      head('nami', id, { eyes: 'open', scaleR: 1.35, mouth: 'w' }) +
      g(
        'lens',
        `<circle cx="104" cy="99" r="19" fill="#e8edff" opacity=".35"/>` +
          `<circle cx="104" cy="99" r="19" fill="none" stroke="${OUT}" stroke-width="10"/>` +
          `<circle cx="104" cy="99" r="19" fill="none" stroke="${P.cobalt}" stroke-width="5"/>` +
          glyph('M118 113 L136 134', P.orange, 7) +
          paw('nami', 134, 134, -30),
      ),
    css:
      kf(
        'lens',
        '0%,100%{transform:translate(0,0) rotate(0)}30%{transform:translate(-3px,1px) rotate(-6deg)}60%{transform:translate(2px,-2px) rotate(4deg)}',
      ) +
      `.lens{${at(134, 134)};animation:lens 3s ease-in-out infinite}` +
      blink('nami', 3),
  },
  {
    id: 'pin',
    cat: 'nami',
    title: 'Clings to a wobbling pin',
    loop: '3 s loop',
    art: (id) =>
      `<g transform="translate(-14 0)">${body('nami')}${collar('nami')}</g>` +
      g(
        'lean',
        `<g transform="translate(-14 2) rotate(8 80 92)">${head('nami', id, { eyes: 'open', brows: 'worried', mouth: 'w' })}</g>`,
      ) +
      g(
        'wobble',
        `<g transform="translate(122 156) rotate(14) scale(2.3)">
        <path d="M0 0 C-8 -9 -10 -14 -10 -19 A10 10 0 1 1 10 -19 C10 -14 8 -9 0 0 Z" fill="${P.orange}" ${st(1.7)}/>
        <circle cx="0" cy="-19" r="3.8" fill="#fffaf0" ${st(1.2)}/>
        <g transform="rotate(-38 3 -24)"><rect x="-6" y="-27.5" width="20" height="7" rx="3.5" fill="#f6dcc0" ${st(1.3)}/><path d="M1 -25.5 L1 -22.5 M4 -25.5 L4 -22.5 M7 -25.5 L7 -22.5" stroke="#c9a27c" stroke-width="0.9" stroke-linecap="round"/></g>
      </g>` +
          paw('nami', 98, 112, -60) +
          paw('nami', 100, 134, -60),
      ),
    css:
      kf(
        'wobble',
        '0%,100%{transform:rotate(0)}25%{transform:rotate(-7deg)}50%{transform:rotate(4deg)}75%{transform:rotate(-2deg)}',
      ) +
      kf(
        'lean',
        '0%,100%{transform:rotate(0)}25%{transform:rotate(-4deg)}50%{transform:rotate(2deg)}',
      ) +
      `.wobble{${at(122, 156)};animation:wobble 3s ease-in-out infinite}.lean{${at(66, 130)};animation:lean 3s ease-in-out infinite}` +
      blink('nami', 3),
  },
];

const BASE =
  '.tb-cut *{fill:#fffaf0;stroke:#fffaf0;stroke-width:14px;stroke-linejoin:round;stroke-linecap:round;opacity:1;stroke-dasharray:none}.tb-sh *{fill:#1d2230;stroke:#1d2230;stroke-width:14px;stroke-linejoin:round;stroke-linecap:round;opacity:1;stroke-dasharray:none}g[class]{transform-box:view-box}';
const STILL =
  '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';

export const svg = (st, { still = false } = {}) => {
  const art = st.art(st.id);
  const css = BASE + (still ? '' : st.css + STILL);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -10 184 184" aria-hidden="true"><style>${css}</style><defs>${headDefs(st.id, st.cat)}</defs><g class="tb-sh" opacity=".16" transform="translate(0 5)">${art}</g><g class="tb-cut">${art}</g>${art}</svg>`;
};

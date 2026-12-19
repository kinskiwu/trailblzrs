import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { STICKERS, svg } from './set.mjs';

const ASSETS = new URL('../../../client/src/assets/cats/', import.meta.url);

for (const sticker of STICKERS) {
  const moving = svg(sticker);
  writeFileSync(new URL(`${sticker.id}.svg`, ASSETS), moving);
  writeFileSync(
    new URL(`${sticker.id}-still.svg`, ASSETS),
    svg(sticker, { still: true }),
  );
  console.log(
    `${sticker.id}: ${gzipSync(moving, { level: 9 }).length} bytes gzipped`,
  );
}

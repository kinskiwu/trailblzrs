import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from '@testing-library/react';
import CarImage from '../src/components/CarImage';
import type { BodyType } from '../src/types';

const BODY_TYPES: BodyType[] = [
  'coupe',
  'hatchback',
  'minivan',
  'pickup',
  'sedan',
  'suv',
  'van',
  'wagon',
];

const readIcon = (bodyType: BodyType) =>
  readFileSync(
    join(process.cwd(), 'src/assets/cars', `${bodyType}.svg`),
    'utf8',
  );

const VIEW_BOX_BOTTOM = 19;

const lowestPoint = (svg: string) => {
  const d = /\sd="([^"]+)"/.exec(svg)?.[1] ?? '';
  let lowest = 0;
  for (const [, command, args] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const numbers = args.match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
    if (command === 'V') lowest = Math.max(lowest, ...numbers);
    else if (command === 'H' || command === 'Z') continue;
    else if (command === 'A')
      for (let i = 6; i < numbers.length; i += 7)
        lowest = Math.max(lowest, numbers[i]);
    else
      for (let i = 1; i < numbers.length; i += 2)
        lowest = Math.max(lowest, numbers[i]);
  }
  return lowest;
};

describe('car icon assets', () => {
  test.each(BODY_TYPES)(
    '%s is a flat icon on the shared 24px grid',
    (bodyType) => {
      const svg = readIcon(bodyType);

      expect(svg).toContain('viewBox="0 4 24 15"');
      expect(svg).not.toMatch(/Gradient|<defs|<ellipse/);
    },
  );

  test.each(BODY_TYPES)('%s fits inside the viewBox', (bodyType) => {
    expect(lowestPoint(readIcon(bodyType))).toBeLessThanOrEqual(
      VIEW_BOX_BOTTOM,
    );
  });

  test('every body type has its own silhouette', () => {
    const outlines = BODY_TYPES.map((bodyType) => readIcon(bodyType));

    expect(new Set(outlines).size).toBe(BODY_TYPES.length);
  });
});

describe('CarImage', () => {
  test.each(BODY_TYPES)('renders an image for %s', (bodyType) => {
    const { container } = render(<CarImage bodyType={bodyType} />);

    expect(container.querySelector('img')).toHaveAttribute('src', 'car.svg');
  });

  test('falls back to the sedan image for an unknown body type', () => {
    const { container } = render(
      <CarImage bodyType={'hovercraft' as BodyType} />,
    );

    expect(container.querySelector('img')).toHaveAttribute('src', 'car.svg');
  });
});

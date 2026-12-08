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

describe('car icon assets', () => {
  test.each(BODY_TYPES)(
    '%s is a flat icon on the shared 24px grid',
    (bodyType) => {
      const svg = readIcon(bodyType);

      expect(svg).toContain('viewBox="0 4 24 15"');
      expect(svg).not.toMatch(/Gradient|<defs|<ellipse/);
    },
  );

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

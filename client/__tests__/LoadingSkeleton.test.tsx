import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen } from '@testing-library/react';
import LoadingSkeleton, {
  type SkeletonVariant,
} from '../src/components/LoadingSkeleton';

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');
const stylesheet = read('src/components/LoadingSkeleton.module.css');
const tokens = read('src/styles/tokens.css');

describe('LoadingSkeleton', () => {
  test.each<[SkeletonVariant, string]>([
    ['app', 'Opening Trailblzrs'],
    ['trip-card', 'Loading your trips'],
    ['park-card', 'Loading parks'],
    ['map', 'Loading the map'],
    ['itinerary', 'Loading your trip'],
  ])('%s is a labelled status with no visible text', (variant, label) => {
    const focusRef = jest.fn();
    render(
      <LoadingSkeleton
        variant={variant}
        label={label}
        focusRef={focusRef}
      />,
    );

    const status = screen.getByRole('status', { name: label });

    expect(status.textContent).toBe('');
    expect(status).toHaveAttribute('tabindex', '-1');
    expect(focusRef).toHaveBeenCalledWith(status);
  });

  test('the sweep moves only transform, runs on --motion-sweep and stops under reduced motion', () => {
    const keyframeProperties = [
      ...stylesheet.matchAll(/@keyframes[^{]+\{((?:[^{}]|\{[^}]*\})*)\}/g),
    ].flatMap(([, body]) =>
      [...body.matchAll(/([a-z-]+):/g)].map(([, p]) => p),
    );
    const reducedMotion =
      /@media \(prefers-reduced-motion: reduce\)\s*\{([^}]*\{[^}]*\})\s*\}/.exec(
        stylesheet,
      )?.[1];

    expect(new Set(keyframeProperties)).toEqual(new Set(['transform']));
    expect(stylesheet).toMatch(/animation:[^;]*var\(--motion-sweep\)/);
    expect(tokens).toMatch(/--motion-sweep:\s*1400ms;/);
    expect(reducedMotion).toMatch(/animation:\s*none/);
  });
});

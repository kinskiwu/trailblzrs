import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render } from '@testing-library/react';
import EmptyStateArt from '../src/components/EmptyStateArt';

const stylesheet = readFileSync(
  join(process.cwd(), 'src/components/EmptyStateArt.module.css'),
  'utf8',
);

describe('EmptyStateArt', () => {
  it('is decorative: hidden from assistive tech with an empty alt', () => {
    const { container } = render(<EmptyStateArt />);

    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
  });

  it('draws a smaller van when asked', () => {
    const { container } = render(<EmptyStateArt small />);

    expect(container.firstElementChild?.className).toMatch(/small/);
    expect(stylesheet).toMatch(/\.small\s*\{[^}]*width:\s*(\d+)px/);
    expect(
      Number(/\.small\s*\{[^}]*width:\s*(\d+)px/.exec(stylesheet)?.[1]),
    ).toBeLessThan(128);
  });

  it('hides the van and its shadow when the image fails to load', () => {
    const { container } = render(<EmptyStateArt />);
    const art = container.firstElementChild;

    expect(art).not.toHaveStyle({ visibility: 'hidden' });

    fireEvent.error(container.querySelector('img')!);

    expect(art).toHaveStyle({ visibility: 'hidden' });
  });

  it('animates only transform and opacity, and stays still under reduced motion', () => {
    const keyframeProperties = [
      ...stylesheet.matchAll(/@keyframes[^{]+\{((?:[^{}]|\{[^}]*\})*)\}/g),
    ].flatMap(([, body]) =>
      [...body.matchAll(/([a-z-]+):/g)]
        .map(([, property]) => property)
        .filter((property) => property !== 'animation-timing-function'),
    );
    const reducedMotion =
      /@media \(prefers-reduced-motion: reduce\)\s*\{([^}]*\{[^}]*\})\s*\}/.exec(
        stylesheet,
      )?.[1];

    expect(new Set(keyframeProperties)).toEqual(
      new Set(['transform', 'opacity']),
    );
    expect(reducedMotion).toMatch(/animation:\s*none/);
  });
});

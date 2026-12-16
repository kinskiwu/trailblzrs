import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import TabBar from '../src/components/TabBar';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import type { ParkSelection } from '../src/types';

const ONE_PICK: ParkSelection[] = [{ parkId: 'yose', visitDate: '2026-12-20' }];

const renderAt = (path: string, picks: ParkSelection[] = []) =>
  render(
    <TripDraftProvider initialSelections={picks}>
      <MemoryRouter initialEntries={[path]}>
        <TabBar />
      </MemoryRouter>
    </TripDraftProvider>,
  );

const mainNav = () => screen.getByRole('navigation', { name: 'Main' });

describe('TabBar', () => {
  test.each([
    ['/', '/'],
    ['/?view=map&state=UT&saved=1', '/?view=map&state=UT&saved=1'],
    ['/trips', '/trips'],
  ])('shows on %s with the tab linking to %s current', (path, href) => {
    renderAt(path);

    expect(mainNav()).not.toHaveClass('phoneHidden');
    expect(screen.getByRole('link', { current: 'page' })).toHaveAttribute(
      'href',
      href,
    );
  });

  test.each([
    { path: '/', picks: ONE_PICK, hidden: true },
    { path: '/parks', picks: ONE_PICK, hidden: true },
    { path: '/parks', picks: [], hidden: false },
    { path: '/plan', picks: [], hidden: true },
    { path: '/trips/abc123', picks: [], hidden: true },
    { path: '/?view=map', picks: ONE_PICK, hidden: true },
  ])(
    'on phones, $path with $picks.length picked hides the bar: $hidden',
    ({ path, picks, hidden }) => {
      renderAt(path, picks);

      expect(mainNav().classList.contains('phoneHidden')).toBe(hidden);
    },
  );

  test('every tab shows its name as visible text', () => {
    renderAt('/?view=map');

    ['Explore', 'Plan', 'Trips'].forEach((name) => {
      expect(screen.getByText(name)).toHaveClass('caption');
    });
  });

  test('the Explore tab draws a paw and keeps its name', () => {
    renderAt('/');

    const explore = screen.getByRole('link', { name: 'Explore' });
    const paw = explore.querySelector('svg');
    expect(paw).toHaveAttribute('aria-hidden', 'true');
    expect(within(explore).getByText('Explore')).toHaveClass('caption');
    expect(paw?.querySelectorAll('ellipse')).toHaveLength(4);
    expect(paw?.querySelectorAll('path')).toHaveLength(1);
  });

  test('the current tab sits on a mint pill with dark text', () => {
    const css = readFileSync(
      join(process.cwd(), 'src/components/TabBar.module.css'),
      'utf8',
    );
    const current = css.match(/\.tab\[aria-current='page'\]\s*\{([^}]*)\}/);

    expect(current?.[1]).toMatch(/background:\s*var\(--highlight\)/);
    expect(current?.[1]).toMatch(/color:\s*var\(--on-highlight\)/);
  });
});

import { render, screen } from '@testing-library/react';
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
});

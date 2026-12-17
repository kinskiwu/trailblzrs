import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from 'react-router';
import MapRedirect from '../src/components/MapRedirect';
import ParksViewToggle from '../src/components/ParksViewToggle';
import { activeTab } from '../src/lib/activeTab';
import { mergeSearchParams } from '../src/lib/mergeSearchParams';
import { useExploreView } from '../src/hooks/useExploreView';
import { useParksFilters } from '../src/hooks/useParksFilters';

type Filters = ReturnType<typeof useParksFilters>;

type ExploreView = ReturnType<typeof useExploreView>;

const renderView = (url: string) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  );
  return renderHook(
    () => ({
      filters: useParksFilters(),
      view: useExploreView(),
      location: useLocation(),
      navigationType: useNavigationType(),
    }),
    { wrapper },
  ).result;
};

const afterChange = (
  url: string,
  change: (filters: Filters, view: ExploreView) => void,
) => {
  const result = renderView(url);
  act(() => change(result.current.filters, result.current.view));
  return result.current;
};

const searchAfter = (
  url: string,
  change: (filters: Filters, view: ExploreView) => void,
) => afterChange(url, change).location.search;

const historyAfter = (
  url: string,
  change: (filters: Filters, view: ExploreView) => void,
) => {
  const { navigationType, location } = afterChange(url, change);
  return `${navigationType} ${location.search}`;
};

const LocationProbe = () => {
  const { pathname, search } = useLocation();
  return <output>{pathname + search}</output>;
};

const afterToggleToMap = (url: string) => {
  render(
    <MemoryRouter initialEntries={[url]}>
      <ParksViewToggle />
      <LocationProbe />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Map' }));
  return screen.getByRole('status').textContent;
};

const redirectedFrom = (url: string) => {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path='/map'
          element={<MapRedirect />}
        />
        <Route
          path='*'
          element={<LocationProbe />}
        />
      </Routes>
    </MemoryRouter>,
  );
  return screen.getByRole('status').textContent;
};

const merged = (previous: string, changes: Record<string, string | null>) =>
  mergeSearchParams(new URLSearchParams(previous), changes).toString();

describe('Explore URL state', () => {
  test.each<[string, () => string, string]>([
    [
      'the list and map toggle keeps every filter and Saved',
      () => afterToggleToMap('/?state=UT&q=x&page=2&saved=1'),
      '/?state=UT&q=x&page=2&saved=1&view=map',
    ],
    [
      '/map redirects to the map view and keeps its params',
      () => redirectedFrom('/map?state=UT&saved=1'),
      '/?state=UT&saved=1&view=map',
    ],
    [
      'showing the list drops view and the open card',
      () =>
        historyAfter('/?view=map&park=yose&saved=1', (_f, v) =>
          v.showView('list'),
        ),
      'PUSH ?saved=1',
    ],
    [
      'showing the view already shown adds no history entry',
      () => historyAfter('/?view=map&state=UT', (_f, v) => v.showView('map')),
      'POP ?view=map&state=UT',
    ],
    [
      'opening a card pushes history',
      () => historyAfter('/?view=map&page=2', (_f, v) => v.openPark('yose')),
      'PUSH ?view=map&page=2&park=yose',
    ],
    [
      'swapping one open card for another replaces history',
      () => historyAfter('/?view=map&park=yose', (_f, v) => v.openPark('zion')),
      'REPLACE ?view=map&park=zion',
    ],
    [
      'an empty value removes its param',
      () => merged('state=UT&q=x', { q: '' }),
      'state=UT',
    ],
    [
      'a filter change resets the page',
      () =>
        searchAfter('/?state=UT&page=3', (f) => f.toggleFilter('state', 'AZ')),
      '?state=AZ%2CUT',
    ],
    [
      'entering Saved drops every filter and the page, and keeps sort and view',
      () =>
        searchAfter(
          '/?state=UT&q=x&camp=rv&page=3&sort=activities&view=map',
          (f) => f.showSaved(),
        ),
      '?sort=activities&view=map&saved=1',
    ],
    [
      'a filter change leaves Saved',
      () =>
        searchAfter('/?saved=1&sort=activities', (f) =>
          f.toggleFilter('state', 'UT'),
        ),
      '?sort=activities&state=UT',
    ],
    [
      'leaving Saved by a filter drops the hidden filters',
      () =>
        searchAfter('/?saved=1&state=UT&q=x&page=2', (f) =>
          f.toggleFilter('scene', 'coast'),
        ),
      '?scene=coast',
    ],
    [
      'Clear leaves Saved with no hidden filters, and keeps sort and view',
      () =>
        searchAfter(
          '/?saved=1&state=UT&q=x&type=historic&sort=activities&view=map',
          (f) => f.leaveSaved(),
        ),
      '?sort=activities&view=map',
    ],
    [
      'a full list ignores another value and pushes no history',
      () =>
        historyAfter('/?scene=coast,lakes,rivers,mountains,canyons', (f) =>
          f.toggleFilter('scene', 'forests'),
        ),
      'POP ?scene=coast,lakes,rivers,mountains,canyons',
    ],
    [
      'leaving Saved by a search drops the hidden filters and pushes history',
      () => historyAfter('/?saved=1&state=UT', (f) => f.setQuery('yose')),
      'PUSH ?q=yose',
    ],
    [
      'a search outside Saved replaces history',
      () => historyAfter('/?state=UT', (f) => f.setQuery('yose')),
      'REPLACE ?state=UT&q=yose',
    ],
    ['the Explore tab is current on /', () => activeTab('/'), '/'],
    ['the Explore tab is current on /parks', () => activeTab('/parks'), '/'],
    ['Plan is current on /plan', () => activeTab('/plan'), '/plan'],
    ['Trips is current on /trips', () => activeTab('/trips'), '/trips'],
  ])('%s', (_name, run, expected) => {
    expect(run()).toBe(expected);
  });

  test.each<[string, string, (view: () => ExploreView) => void, string]>([
    [
      'closing a park the app opened goes back, so Close and Back agree',
      '/?page=2',
      (view) => {
        act(() => view().openPark('yose'));
        act(() => view().closePark());
      },
      'POP ?page=2',
    ],
    [
      'closing a park opened by a link replaces the entry',
      '/?page=2&park=yose',
      (view) => act(() => view().closePark()),
      'REPLACE ?page=2',
    ],
    [
      'closing details goes back to the open card',
      '/?page=2&park=yose',
      (view) => {
        act(() => view().openDetails());
        act(() => view().closeDetails());
      },
      'POP ?page=2&park=yose',
    ],
  ])('%s', (_name, url, run, expected) => {
    const result = renderView(url);

    run(() => result.current.view);

    const { navigationType, location } = result.current;
    expect(`${navigationType} ${location.search}`).toBe(expected);
  });
});

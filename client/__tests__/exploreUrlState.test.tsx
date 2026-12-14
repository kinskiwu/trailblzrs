import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router';
import ParksViewToggle from '../src/components/ParksViewToggle';
import { activeTab } from '../src/lib/activeTab';
import { mergeSearchParams } from '../src/lib/mergeSearchParams';
import { useParksFilters } from '../src/hooks/useParksFilters';

type Filters = ReturnType<typeof useParksFilters>;

const afterChange = (url: string, change: (filters: Filters) => void) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  );
  const { result } = renderHook(
    () => ({
      filters: useParksFilters(),
      location: useLocation(),
      navigationType: useNavigationType(),
    }),
    { wrapper },
  );
  act(() => change(result.current.filters));
  return result.current;
};

const searchAfter = (url: string, change: (filters: Filters) => void) =>
  afterChange(url, change).location.search;

const historyAfter = (url: string, change: (filters: Filters) => void) => {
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
      <ParksViewToggle view='list' />
      <LocationProbe />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('link', { name: 'Map' }));
  return screen.getByRole('status').textContent;
};

const merged = (previous: string, changes: Record<string, string | null>) =>
  mergeSearchParams(new URLSearchParams(previous), changes).toString();

describe('Explore URL state', () => {
  test.each<[string, () => string, string]>([
    [
      'the list and map toggle keeps every filter and Saved',
      () => afterToggleToMap('/?state=UT&q=x&page=2&saved=1'),
      '/map?state=UT&q=x&page=2&saved=1',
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
    ['the Explore tab is current on /map', () => activeTab('/map'), '/'],
    ['Plan is current on /plan', () => activeTab('/plan'), '/plan'],
    ['Trips is current on /trips', () => activeTab('/trips'), '/trips'],
  ])('%s', (_name, run, expected) => {
    expect(run()).toBe(expected);
  });
});

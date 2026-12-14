import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { activeTab } from '../src/lib/activeTab';
import { mergeSearchParams } from '../src/lib/mergeSearchParams';
import { useParksFilters } from '../src/hooks/useParksFilters';

type Filters = ReturnType<typeof useParksFilters>;

const searchAfter = (url: string, change: (filters: Filters) => void) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  );
  const { result } = renderHook(
    () => ({ filters: useParksFilters(), location: useLocation() }),
    { wrapper },
  );
  act(() => change(result.current.filters));
  return result.current.location.search;
};

const merged = (previous: string, changes: Record<string, string | null>) =>
  mergeSearchParams(new URLSearchParams(previous), changes).toString();

describe('Explore URL state', () => {
  test.each<[string, () => string, string]>([
    [
      'the list and map toggle keeps every filter',
      () => merged('state=UT&q=x&page=2', { view: 'map' }),
      'state=UT&q=x&page=2&view=map',
    ],
    [
      'an empty value removes its param',
      () => merged('state=UT&q=x', { q: '' }),
      'state=UT',
    ],
    [
      'a filter change resets the page',
      () => searchAfter('/?state=UT&page=3', (f) => f.setState('AZ')),
      '?state=AZ',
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
      () => searchAfter('/?saved=1&sort=activities', (f) => f.setState('UT')),
      '?sort=activities&state=UT',
    ],
    [
      'a search leaves Saved',
      () => searchAfter('/?saved=1', (f) => f.setQuery('yose')),
      '?q=yose',
    ],
    ['the Explore tab is current on /', () => activeTab('/'), '/'],
    ['the Explore tab is current on /map', () => activeTab('/map'), '/'],
    ['Plan is current on /plan', () => activeTab('/plan'), '/plan'],
    ['Trips is current on /trips', () => activeTab('/trips'), '/trips'],
  ])('%s', (_name, run, expected) => {
    expect(run()).toBe(expected);
  });
});

import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ApiProvider } from '../src/api/ApiProvider';
import { MemoryRouter } from 'react-router';
import { useParksFilters } from '../src/hooks/useParksFilters';
import { NO_PARK_FILTERS } from '../src/lib/parkFilters';
import { useParksByIds, useParksPage } from '../src/queries/parks';
import type { Park } from '../src/types';
import {
  newQueryClient,
  stubApis,
  type ApiOverrides,
} from './support/stubApis';

const park = (parkId: string): Park => ({
  parkId,
  activities: [],
  topics: [],
});

const wrapperFor = (parks: ApiOverrides['parks']) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider apis={stubApis({ parks })}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  return Wrapper;
};

describe('useParksByIds', () => {
  test('keeps the parks it has while it loads a longer list of ids', async () => {
    const getParksByIds = jest.fn((ids: string[]) =>
      Promise.resolve(ids.map(park)),
    );
    const { result, rerender } = renderHook(({ ids }) => useParksByIds(ids), {
      wrapper: wrapperFor({ getParksByIds }),
      initialProps: { ids: ['a'] },
    });
    await waitFor(() => expect(result.current.data).toHaveLength(1));

    rerender({ ids: ['a', 'b'] });

    expect(result.current.data).toEqual([park('a')]);
  });
});

describe('useParksPage', () => {
  test('asks the API for the page in the chosen sort', async () => {
    const getParks = jest.fn(async () => ({
      parks: [],
      pageCount: 0,
      total: 0,
    }));

    renderHook(
      () =>
        useParksPage({
          ...NO_PARK_FILTERS,
          page: 2,
          state: ['UT'],
          sort: 'activities',
        }),
      { wrapper: wrapperFor({ getParks }) },
    );

    await waitFor(() =>
      expect(getParks).toHaveBeenCalledWith({
        ...NO_PARK_FILTERS,
        page: 2,
        state: ['UT'],
        sort: 'activities',
      }),
    );
  });

  test.each([
    ['state=AZ,UT', 'state=UT,AZ'],
    ['state=az,UT&type=bogus', 'state=UT,AZ,ut'],
  ])('/?%s and /?%s share one cache entry', async (first, second) => {
    const getParks = jest.fn(async () => ({
      parks: [],
      pageCount: 0,
      total: 0,
    }));
    const client = newQueryClient();
    const renderAt = (search: string) =>
      renderHook(
        () => {
          const { filters } = useParksFilters();
          return useParksPage({ ...filters, page: 1, sort: 'name' });
        },
        {
          wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
              <ApiProvider apis={stubApis({ parks: { getParks } })}>
                <MemoryRouter initialEntries={[`/?${search}`]}>
                  {children}
                </MemoryRouter>
              </ApiProvider>
            </QueryClientProvider>
          ),
        },
      );

    const { result } = renderAt(first);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const again = renderAt(second);

    await waitFor(() => expect(again.result.current.isSuccess).toBe(true));
    expect(getParks).toHaveBeenCalledTimes(1);
  });
});

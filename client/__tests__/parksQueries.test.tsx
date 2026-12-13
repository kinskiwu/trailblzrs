import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ApiProvider } from '../src/api/ApiProvider';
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
  historicalRelevance: [],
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
    const getParks = jest.fn(async () => ({ parks: [], pageCount: 0 }));

    renderHook(
      () => useParksPage({ page: 2, state: 'UT', sort: 'activities' }),
      { wrapper: wrapperFor({ getParks }) },
    );

    await waitFor(() =>
      expect(getParks).toHaveBeenCalledWith({
        page: 2,
        state: 'UT',
        q: undefined,
        sort: 'activities',
      }),
    );
  });
});

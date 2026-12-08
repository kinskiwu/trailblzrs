import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiProvider } from '../src/api/ApiProvider';
import { useParksByIds } from '../src/queries/parks';
import type { Park } from '../src/types';
import { unusedApis } from './support/unusedApis';

const park = (parkId: string): Park => ({
  parkId,
  activities: [],
  historicalRelevance: [],
});

const wrapperFor = (getParksByIds: (ids: string[]) => Promise<Park[]>) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ApiProvider
        apis={{
          ...unusedApis,
          parks: {
            getParks: jest.fn(),
            getParksByIds,
            getPins: jest.fn(),
            getAlerts: jest.fn(),
          },
          trips: {
            getTrip: jest.fn(),
            listTrips: jest.fn(),
            createTrip: jest.fn(),
            updateTrip: jest.fn(),
            getTripRoute: jest.fn(),
          },
        }}
      >
        {children}
      </ApiProvider>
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
      wrapper: wrapperFor(getParksByIds),
      initialProps: { ids: ['a'] },
    });
    await waitFor(() => expect(result.current.data).toHaveLength(1));

    rerender({ ids: ['a', 'b'] });

    expect(result.current.data).toEqual([park('a')]);
  });
});

import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ApiProvider } from '../src/api/ApiProvider';
import {
  TripDraftProvider,
  useTripDraft,
} from '../src/contexts/TripDraftContext';
import { tripKeys, useDeleteTrip } from '../src/queries/trips';
import type { Trip } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

const trip: Trip = {
  tripId: 'trip-1',
  tripDetails: [],
  isOwner: true,
  ownerName: 'Ana Wu',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z',
};

describe('useDeleteTrip', () => {
  test.each([
    ['trip-1', true],
    ['trip-2', false],
  ])(
    'deleting %s drops its cache, and resets the draft only when it is being edited: %s',
    async (deletedId, draftReset) => {
      const cache = { delete: jest.fn().mockResolvedValue(true) };
      Object.defineProperty(globalThis, 'caches', {
        value: { open: jest.fn().mockResolvedValue(cache) },
        configurable: true,
      });
      const queryClient = newQueryClient();
      queryClient.setQueryData(tripKeys.detail(deletedId), trip);
      queryClient.setQueryData(tripKeys.route(deletedId), { days: [] });
      const apis = stubApis({
        trips: { deleteTrip: jest.fn().mockResolvedValue(undefined) },
      });
      const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          <ApiProvider apis={apis}>
            <TripDraftProvider>{children}</TripDraftProvider>
          </ApiProvider>
        </QueryClientProvider>
      );
      const { result } = renderHook(
        () => ({ draft: useTripDraft(), remove: useDeleteTrip() }),
        { wrapper },
      );
      act(() => result.current.draft.startEditing(trip));
      expect(result.current.draft.editingTripId).toBe('trip-1');

      await act(() => result.current.remove.mutateAsync(deletedId));

      expect(apis.trips.deleteTrip).toHaveBeenCalledWith(deletedId);
      expect(
        queryClient.getQueryData(tripKeys.detail(deletedId)),
      ).toBeUndefined();
      expect(
        queryClient.getQueryData(tripKeys.route(deletedId)),
      ).toBeUndefined();
      await waitFor(() =>
        expect(cache.delete).toHaveBeenCalledWith(`/api/trips/${deletedId}`),
      );
      expect(result.current.draft.editingTripId).toBe(
        draftReset ? null : 'trip-1',
      );
    },
  );
});

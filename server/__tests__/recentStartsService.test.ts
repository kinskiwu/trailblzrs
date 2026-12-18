import { jest } from '@jest/globals';
import {
  RECENT_START_LIMIT,
  RecentStartsService,
} from '../src/services/recentStartsService.js';
import type { Place } from '../src/types.js';

const place = (placeId: string): Place => ({
  placeId,
  label: `${placeId} label`,
  lat: 1,
  lon: 2,
});

const build = (ids: string[], failing: string[] = []) => {
  const recentStartPlaceIds = jest
    .fn<(ownerId: string, limit: number) => Promise<string[]>>()
    .mockResolvedValue(ids);
  const resolve = jest.fn(async (placeId: string) => {
    if (failing.includes(placeId)) throw new Error('unavailable');
    return place(placeId);
  });
  const entries = new Map<string, Place>();
  const service = new RecentStartsService(
    { recentStartPlaceIds },
    { resolve },
    entries,
  );
  return { service, recentStartPlaceIds, resolve };
};

describe('RecentStartsService.list', () => {
  test('resolves the owner’s recent start ids, most recent first', async () => {
    const { service, recentStartPlaceIds, resolve } = build(['B', 'A']);

    const places = await service.list('u1');

    expect(recentStartPlaceIds).toHaveBeenCalledWith('u1', RECENT_START_LIMIT);
    expect(places).toEqual([place('B'), place('A')]);
    expect(resolve).toHaveBeenCalledWith('B');
  });

  test('looks each place up once and leaves out one that no longer resolves', async () => {
    const { service, resolve } = build(['A', 'GONE'], ['GONE']);

    await service.list('u1');
    const places = await service.list('u1');

    expect(places).toEqual([place('A')]);
    expect(resolve.mock.calls.filter(([id]) => id === 'A')).toHaveLength(1);
  });
});

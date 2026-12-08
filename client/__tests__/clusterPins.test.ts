import { clusterPins } from '../src/lib/clusterPins';
import type { ParkPin } from '../src/types';

const pin = (parkId: string, lat: number, lon: number): ParkPin => ({
  parkId,
  name: parkId,
  lat,
  lon,
});

const NEAR_A = pin('a', 38.7, -109.6);
const ONE_KM_FROM_A = pin('b', 38.709, -109.6);
const FAR = pin('far', 44.35, -68.2);

describe('clusterPins', () => {
  test('keeps pins apart when they are far apart on screen', () => {
    const items = clusterPins([NEAR_A, FAR], 3);

    expect(items.map(({ kind }) => kind)).toEqual(['pin', 'pin']);
  });

  test('groups pins closer than 44 px into one cluster with their count', () => {
    const items = clusterPins([NEAR_A, ONE_KM_FROM_A], 3);

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: 'cluster', count: 2 });
  });

  test('a cluster says which zoom separates its pins', () => {
    const [cluster] = clusterPins([NEAR_A, ONE_KM_FROM_A], 3);
    if (cluster.kind !== 'cluster') throw new Error('expected a cluster');

    expect(cluster.expansionZoom).toBeGreaterThan(3);
    expect(
      clusterPins([NEAR_A, ONE_KM_FROM_A], cluster.expansionZoom).map(
        ({ kind }) => kind,
      ),
    ).toEqual(['pin', 'pin']);
  });

  test('pins on the same point stop clustering at a finite zoom', () => {
    const [cluster] = clusterPins([NEAR_A, pin('same', 38.7, -109.6)], 3);
    if (cluster.kind !== 'cluster') throw new Error('expected a cluster');

    expect(Number.isFinite(cluster.expansionZoom)).toBe(true);
    expect(
      clusterPins([NEAR_A, pin('same', 38.7, -109.6)], cluster.expansionZoom),
    ).toHaveLength(2);
  });

  test('a fractional zoom groups pins as the nearest whole zoom does', () => {
    const west = pin('west', 38.7, -109.6);
    const east = pin('east', 38.7, -108.1);

    expect(clusterPins([west, east], 5).map(({ kind }) => kind)).toEqual([
      'cluster',
    ]);
    expect(clusterPins([west, east], 5.6).map(({ kind }) => kind)).toEqual([
      'pin',
      'pin',
    ]);
  });

  test('returns nothing for no pins', () => {
    expect(clusterPins([], 3)).toEqual([]);
  });
});

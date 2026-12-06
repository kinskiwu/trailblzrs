import { projectToBox } from '../src/lib/routeOutline';

describe('projectToBox', () => {
  test('puts north up and east right, inside the box', () => {
    const [southWest, northEast] = projectToBox(
      [
        [-120, 37],
        [-119, 38],
      ],
      { width: 300, height: 200, padding: 10 },
    );

    expect(northEast.y).toBeLessThan(southWest.y);
    expect(northEast.x).toBeGreaterThan(southWest.x);
    for (const { x, y } of [southWest, northEast]) {
      expect(x).toBeGreaterThanOrEqual(10);
      expect(x).toBeLessThanOrEqual(290);
      expect(y).toBeGreaterThanOrEqual(10);
      expect(y).toBeLessThanOrEqual(190);
    }
  });

  test('handles a route with more points than a spread call allows', () => {
    const longRoute: [number, number][] = Array.from(
      { length: 200_000 },
      (_, i) => [-120 + i / 100_000, 37],
    );

    expect(
      projectToBox(longRoute, { width: 300, height: 200, padding: 10 }),
    ).toHaveLength(200_000);
  });

  test('a single point lands in the middle', () => {
    expect(
      projectToBox([[-120, 37]], { width: 300, height: 200, padding: 10 }),
    ).toEqual([{ x: 150, y: 100 }]);
  });
});

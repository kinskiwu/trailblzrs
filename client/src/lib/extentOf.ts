export const extentOf = (points: [number, number][]) =>
  points.reduce(
    (extent, [lon, lat]) => ({
      minLon: Math.min(extent.minLon, lon),
      maxLon: Math.max(extent.maxLon, lon),
      minLat: Math.min(extent.minLat, lat),
      maxLat: Math.max(extent.maxLat, lat),
    }),
    {
      minLon: Infinity,
      maxLon: -Infinity,
      minLat: Infinity,
      maxLat: -Infinity,
    },
  );

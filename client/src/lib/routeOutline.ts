export interface BoxSize {
  width: number;
  height: number;
  padding: number;
}

export interface BoxPoint {
  x: number;
  y: number;
}

const DEGREES_TO_RADIANS = Math.PI / 180;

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

/** Fits [lon, lat] points into a box, north up, with x scaled by cos(latitude). */
export const projectToBox = (
  points: [number, number][],
  { width, height, padding }: BoxSize,
): BoxPoint[] => {
  if (points.length === 0) return [];

  const { minLon, maxLon, minLat, maxLat } = extentOf(points);
  const lonScale = Math.cos(((minLat + maxLat) / 2) * DEGREES_TO_RADIANS);
  const spanX = (maxLon - minLon) * lonScale;
  const spanY = maxLat - minLat;
  const innerWidth = width - 2 * padding;
  const innerHeight = height - 2 * padding;
  const scale =
    spanX === 0 && spanY === 0
      ? 0
      : Math.min(
          spanX === 0 ? Infinity : innerWidth / spanX,
          spanY === 0 ? Infinity : innerHeight / spanY,
        );
  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;

  return points.map(([lon, lat]) => ({
    x: offsetX + (lon - minLon) * lonScale * scale,
    y: offsetY + (maxLat - lat) * scale,
  }));
};

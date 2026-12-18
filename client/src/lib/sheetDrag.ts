const CLOSE_DISTANCE_PX = 100;
const FLICK_MIN_DISTANCE_PX = 24;
const FLICK_SPEED_PX_PER_MS = 0.5;

export const closesOnRelease = (distancePx: number, durationMs: number) =>
  distancePx >= CLOSE_DISTANCE_PX ||
  (distancePx >= FLICK_MIN_DISTANCE_PX &&
    distancePx / Math.max(durationMs, 1) >= FLICK_SPEED_PX_PER_MS);

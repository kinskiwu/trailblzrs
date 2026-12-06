import type { TripRoute } from '../types';

export const visitOrder = (route: TripRoute): string[] => [
  ...new Set(route.days.flatMap((day) => day.parkIds)),
];

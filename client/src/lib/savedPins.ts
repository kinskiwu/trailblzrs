import type { Park, ParkPin } from '../types';

export const savedPins = (parks: Park[]): ParkPin[] =>
  parks.flatMap(({ parkId, name, geolocation }) => {
    const { latitude, longitude } = geolocation ?? {};
    return typeof latitude === 'number' && typeof longitude === 'number'
      ? [{ parkId, name: name ?? '', lat: latitude, lon: longitude }]
      : [];
  });

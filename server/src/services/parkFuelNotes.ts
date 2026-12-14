import type { FuelNote } from '../types.js';

// Owner-reviewed 2026-12-13. "yes" rows come from NPS /amenities/parksplaces ("Fuel (Unleaded)").
export const PARK_FUEL_NOTES: Readonly<Record<string, FuelNote>> = {
  yell: { fuelInside: 'yes' },
  grte: { fuelInside: 'yes' },
  yose: { fuelInside: 'yes' },
  grca: { fuelInside: 'yes' },
  bibe: { fuelInside: 'yes' },
  deva: { fuelInside: 'yes' },
  shen: { fuelInside: 'yes' },
  crla: { fuelInside: 'yes' },
  zion: { fuelInside: 'no', nearestTown: 'Springdale' },
  arch: { fuelInside: 'no', nearestTown: 'Moab' },
  cany: { fuelInside: 'no', nearestTown: 'Moab' },
  brca: { fuelInside: 'no', nearestTown: 'Bryce Canyon City' },
  care: { fuelInside: 'no', nearestTown: 'Torrey' },
  jotr: { fuelInside: 'no', nearestTown: 'Twentynine Palms' },
  romo: { fuelInside: 'no', nearestTown: 'Estes Park' },
  grsm: { fuelInside: 'no', nearestTown: 'Gatlinburg' },
  acad: { fuelInside: 'no', nearestTown: 'Bar Harbor' },
};

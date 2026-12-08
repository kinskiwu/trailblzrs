import Supercluster from 'supercluster';
import type { ParkPin } from '../types';

const CLUSTER_RADIUS_PX = 44;
const GOOGLE_WORLD_TILE_PX = 256;
const WHOLE_WORLD: [number, number, number, number] = [-180, -90, 180, 90];

export type MapItem =
  | { kind: 'pin'; pin: ParkPin }
  | {
      kind: 'cluster';
      id: number;
      lat: number;
      lon: number;
      count: number;
      expansionZoom: number;
    };

export const clusterPins = (pins: ParkPin[], zoom: number): MapItem[] => {
  const index = new Supercluster<ParkPin>({
    radius: CLUSTER_RADIUS_PX,
    extent: GOOGLE_WORLD_TILE_PX,
  }).load(
    pins.map((pin) => ({
      type: 'Feature',
      properties: pin,
      geometry: { type: 'Point', coordinates: [pin.lon, pin.lat] },
    })),
  );

  return index
    .getClusters(WHOLE_WORLD, Math.round(zoom))
    .map((feature): MapItem => {
      const [lon, lat] = feature.geometry.coordinates;
      return 'cluster' in feature.properties
        ? {
            kind: 'cluster',
            id: feature.properties.cluster_id,
            lat,
            lon,
            count: feature.properties.point_count,
            expansionZoom: index.getClusterExpansionZoom(
              feature.properties.cluster_id,
            ),
          }
        : { kind: 'pin', pin: feature.properties };
    });
};

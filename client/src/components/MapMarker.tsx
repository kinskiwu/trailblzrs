import type { ReactNode } from 'react';
import { AdvancedMarker } from '@vis.gl/react-google-maps';

const ANCHOR_POINTS = {
  center: ['50%', '50%'],
  bottom: ['50%', '100%'],
} as const;

interface MapMarkerProps {
  lat: number;
  lon: number;
  anchor?: keyof typeof ANCHOR_POINTS;
  children: ReactNode;
}

const MapMarker = ({
  lat,
  lon,
  anchor = 'center',
  children,
}: MapMarkerProps) => (
  <AdvancedMarker
    position={{ lat, lng: lon }}
    anchorPoint={[...ANCHOR_POINTS[anchor]]}
  >
    {children}
  </AdvancedMarker>
);

export default MapMarker;

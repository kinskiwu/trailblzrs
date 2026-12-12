import { use, type ComponentProps } from 'react';
import {
  APILoadingStatus,
  Map,
  useApiLoadingStatus,
} from '@vis.gl/react-google-maps';
import { GoogleMapsConfigContext } from './GoogleMapsProvider';
import styles from './MapCanvas.module.css';

type MapCanvasProps = Omit<ComponentProps<typeof Map>, 'mapId'>;

const FAILED_STATUSES: string[] = [
  APILoadingStatus.FAILED,
  APILoadingStatus.AUTH_FAILURE,
];

const MapUnavailable = () => (
  <p className={styles.unavailable}>Map unavailable</p>
);

const LoadedMap = ({
  mapId,
  children,
  ...mapProps
}: MapCanvasProps & { mapId: string }) => {
  const status = useApiLoadingStatus();

  // Map draws Google's own error card on AUTH_FAILURE, which clashes with the app.
  if (FAILED_STATUSES.includes(status)) return <MapUnavailable />;

  return (
    <Map
      mapId={mapId}
      disableDefaultUI
      style={{ width: '100%', height: '100%' }}
      {...mapProps}
    >
      {children}
    </Map>
  );
};

const MapCanvas = (props: MapCanvasProps) => {
  const { apiKey, mapId } = use(GoogleMapsConfigContext);

  return apiKey && mapId ? (
    <LoadedMap
      mapId={mapId}
      {...props}
    />
  ) : (
    <MapUnavailable />
  );
};

export default MapCanvas;

import { use, useSyncExternalStore, type ComponentProps } from 'react';
import {
  APILoadingStatus,
  Map,
  useApiLoadingStatus,
} from '@vis.gl/react-google-maps';
import { GoogleMapsConfigContext } from './GoogleMapsProvider';
import CatArt from './CatArt';
import styles from './MapCanvas.module.css';

type MapCanvasProps = Omit<ComponentProps<typeof Map>, 'mapId'>;

declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

let isKeyRejected = false;
const keyRejectedListeners = new Set<() => void>();

// @vis.gl/react-google-maps 1.10 never sets AUTH_FAILURE; Google calls this global instead.
// https://developers.google.com/maps/documentation/javascript/events#auth-errors
window.gm_authFailure = () => {
  isKeyRejected = true;
  keyRejectedListeners.forEach((notify) => notify());
};

const subscribeToKeyRejected = (notify: () => void) => {
  keyRejectedListeners.add(notify);
  return () => keyRejectedListeners.delete(notify);
};

const useIsKeyRejected = () =>
  useSyncExternalStore(subscribeToKeyRejected, () => isKeyRejected);

export const MapUnavailable = ({ className = '' }: { className?: string }) => (
  <div className={`${styles.unavailable} ${className}`}>
    <CatArt
      cat='pin'
      size={96}
    />
    <p>The map can&apos;t load right now. Your parks and dates still work.</p>
  </div>
);

const LoadedMap = ({
  mapId,
  children,
  ...mapProps
}: MapCanvasProps & { mapId: string }) => {
  const status = useApiLoadingStatus();
  const isKeyRejectedByGoogle = useIsKeyRejected();

  if (status === APILoadingStatus.FAILED) return <MapUnavailable />;

  return (
    <Map
      mapId={mapId}
      disableDefaultUI
      style={{ width: '100%', height: '100%' }}
      {...mapProps}
    >
      {children}
      {/* Covers Google's own error card; unmounting the map instead crashes its markers. */}
      {isKeyRejectedByGoogle && <MapUnavailable className={styles.cover} />}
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

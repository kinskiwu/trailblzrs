import { use, type ComponentProps } from 'react';
import { Map } from '@vis.gl/react-google-maps';
import { GoogleMapsConfigContext } from './GoogleMapsProvider';
import styles from './MapCanvas.module.css';

type MapCanvasProps = Omit<ComponentProps<typeof Map>, 'mapId'>;

const MapCanvas = ({ children, ...mapProps }: MapCanvasProps) => {
  const { apiKey, mapId } = use(GoogleMapsConfigContext);

  return apiKey ? (
    <Map
      mapId={mapId}
      disableDefaultUI
      style={{ width: '100%', height: '100%' }}
      {...mapProps}
    >
      {children}
    </Map>
  ) : (
    <p className={styles.unavailable}>Map unavailable</p>
  );
};

export default MapCanvas;

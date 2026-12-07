import { useEffect, useState } from 'react';
import { useMap } from '@vis.gl/react-google-maps';
import { extentOf } from '../lib/routeOutline';
import { useParkAlerts } from '../queries/parks';
import type { Park } from '../types';
import AddButton from './AddButton';
import MapCanvas from './MapCanvas';
import MapMarker from './MapMarker';
import styles from './ParksMap.module.css';

const FIT_PADDING = { top: 160, right: 48, bottom: 220, left: 48 };
const MAX_VERTICAL_PADDING_SHARE = 0.6;

const fitPaddingFor = (containerHeight: number) => {
  const vertical = FIT_PADDING.top + FIT_PADDING.bottom;
  const scale = Math.min(
    1,
    (containerHeight * MAX_VERTICAL_PADDING_SHARE) / vertical,
  );
  return {
    ...FIT_PADDING,
    top: FIT_PADDING.top * scale,
    bottom: FIT_PADDING.bottom * scale,
  };
};
const MAX_FIT_ZOOM = 9;
const UNITED_STATES_VIEW = { center: { lat: 39.8, lng: -98.5 }, zoom: 3 };

interface ParksMapProps {
  parks: Park[];
  selectedIds: string[];
  canAdd?: boolean;
  onToggle: (parkId: string) => void;
}

interface Pin {
  park: Park;
  lat: number;
  lon: number;
}

const pinOf = (park: Park): Pin[] => {
  const { latitude, longitude } = park.geolocation ?? {};
  return typeof latitude === 'number' && typeof longitude === 'number'
    ? [{ park, lat: latitude, lon: longitude }]
    : [];
};

interface FitToBoundsProps {
  bounds: google.maps.LatLngBoundsLiteral;
  boundsKey: string;
}

const FitToBounds = ({ bounds, boundsKey }: FitToBoundsProps) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !boundsKey) return;
    map.fitBounds(bounds, fitPaddingFor(map.getDiv().clientHeight));
    if ((map.getZoom() ?? 0) > MAX_FIT_ZOOM) map.setZoom(MAX_FIT_ZOOM);
    // bounds is rebuilt every render; boundsKey is its value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, boundsKey]);

  return null;
};

const nameOf = (park: Park) => park.name ?? park.parkId;

const ParksMap = ({
  parks,
  selectedIds,
  canAdd = true,
  onToggle,
}: ParksMapProps) => {
  const [openParkId, setOpenParkId] = useState<string>();

  const pins = parks.flatMap(pinOf);
  const pinnedIds = new Set(pins.map(({ park }) => park.parkId));
  const unpinned = parks.filter((park) => !pinnedIds.has(park.parkId));
  const openPark = pins.find(({ park }) => park.parkId === openParkId)?.park;
  const isOpenParkSelected = openPark
    ? selectedIds.includes(openPark.parkId)
    : false;

  const alertCount =
    useParkAlerts(openPark ? [openPark.parkId] : []).get(openPark?.parkId ?? '')
      ?.length ?? 0;
  const { minLon, maxLon, minLat, maxLat } = extentOf(
    pins.map(({ lon, lat }): [number, number] => [lon, lat]),
  );
  const bounds = { north: maxLat, south: minLat, east: maxLon, west: minLon };
  const boundsKey = pins.length ? Object.values(bounds).join(',') : '';

  return (
    <div className={styles.map}>
      <MapCanvas
        {...(pins.length
          ? {
              defaultBounds: {
                ...bounds,
                padding: fitPaddingFor(window.innerHeight),
              },
            }
          : {
              defaultCenter: UNITED_STATES_VIEW.center,
              defaultZoom: UNITED_STATES_VIEW.zoom,
            })}
      >
        <FitToBounds
          bounds={bounds}
          boundsKey={boundsKey}
        />
        {pins.map(({ park, lat, lon }) => {
          const pickOrder = selectedIds.indexOf(park.parkId) + 1;
          const isOpen = park.parkId === openParkId;
          const showsPhoto = Boolean(park.image) && (pickOrder > 0 || isOpen);
          return (
            <MapMarker
              key={park.parkId}
              lat={lat}
              lon={lon}
              anchor={showsPhoto ? 'bottom' : 'center'}
            >
              <button
                type='button'
                className={styles.pin}
                aria-label={
                  pickOrder
                    ? `${nameOf(park)}, pick ${pickOrder}`
                    : nameOf(park)
                }
                onClick={() => setOpenParkId(park.parkId)}
              >
                {showsPhoto ? (
                  <span
                    className={[styles.bubble, pickOrder && styles.picked]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <img
                      src={park.image}
                      alt=''
                      className={styles.bubbleImage}
                    />
                    {pickOrder > 0 && (
                      <span className={styles.order}>{pickOrder}</span>
                    )}
                  </span>
                ) : (
                  <span
                    className={[styles.dot, pickOrder && styles.pickedDot]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {pickOrder || ''}
                  </span>
                )}
              </button>
            </MapMarker>
          );
        })}
      </MapCanvas>
      {unpinned.length > 0 && (
        <p className={styles.notice}>
          Not on the map: {unpinned.map(nameOf).join(', ')}
        </p>
      )}
      {openPark && (
        <section
          className={styles.peek}
          aria-label={nameOf(openPark)}
        >
          {openPark.image && (
            <img
              src={openPark.image}
              alt=''
              className={styles.photo}
            />
          )}
          <div className={styles.peekBody}>
            <h2 className={styles.peekTitle}>{nameOf(openPark)}</h2>
            {openPark.state && (
              <p className={styles.peekState}>{openPark.state}</p>
            )}
            {alertCount > 0 && (
              <p className={styles.peekAlerts}>
                {alertCount} {alertCount === 1 ? 'alert' : 'alerts'}
              </p>
            )}
            {!isOpenParkSelected && !canAdd && (
              <p className={styles.peekState}>Pick a visit date to add parks</p>
            )}
          </div>
          <AddButton
            name={nameOf(openPark)}
            selected={isOpenParkSelected}
            tone='solid'
            disabled={!isOpenParkSelected && !canAdd}
            onClick={() => onToggle(openPark.parkId)}
          />
          <button
            type='button'
            className={styles.close}
            aria-label='Close'
            onClick={() => setOpenParkId(undefined)}
          >
            ×
          </button>
        </section>
      )}
    </div>
  );
};

export default ParksMap;

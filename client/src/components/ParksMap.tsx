import { useEffect, useRef, useState } from 'react';
import Map, { Marker, type MapRef } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { extentOf } from '../lib/routeOutline';
import type { Park } from '../types';
import { MAP_STYLE } from './TripMap';
import styles from './ParksMap.module.css';

const FIT_PADDING = { top: 64, right: 48, bottom: 48, left: 48 };
const MAX_FIT_ZOOM = 9;
const UNITED_STATES_VIEW = { longitude: -98.5, latitude: 39.8, zoom: 3 };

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

const nameOf = (park: Park) => park.name ?? park.parkId;

const ParksMap = ({
  parks,
  selectedIds,
  canAdd = true,
  onToggle,
}: ParksMapProps) => {
  const mapRef = useRef<MapRef>(null);
  const [openParkId, setOpenParkId] = useState<string>();

  const pins = parks.flatMap(pinOf);
  const pinnedIds = new Set(pins.map(({ park }) => park.parkId));
  const unpinned = parks.filter((park) => !pinnedIds.has(park.parkId));
  const openPark = pins.find(({ park }) => park.parkId === openParkId)?.park;
  const isOpenParkSelected = openPark
    ? selectedIds.includes(openPark.parkId)
    : false;

  const { minLon, maxLon, minLat, maxLat } = extentOf(
    pins.map(({ lon, lat }): [number, number] => [lon, lat]),
  );
  const bounds: [[number, number], [number, number]] = [
    [minLon, minLat],
    [maxLon, maxLat],
  ];
  const boundsKey = pins.length ? bounds.flat().join(',') : '';

  useEffect(() => {
    if (boundsKey)
      mapRef.current?.fitBounds(bounds, {
        padding: FIT_PADDING,
        maxZoom: MAX_FIT_ZOOM,
        duration: 0,
      });
    // bounds is rebuilt every render; boundsKey is its value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundsKey]);

  return (
    <div className={styles.container}>
      <div className={styles.map}>
        <Map
          ref={mapRef}
          mapStyle={MAP_STYLE}
          initialViewState={
            pins.length
              ? {
                  bounds,
                  fitBoundsOptions: {
                    padding: FIT_PADDING,
                    maxZoom: MAX_FIT_ZOOM,
                  },
                }
              : UNITED_STATES_VIEW
          }
          cooperativeGestures
          style={{ width: '100%', height: '100%' }}
        >
          {pins.map(({ park, lat, lon }) => {
            const pickOrder = selectedIds.indexOf(park.parkId) + 1;
            return (
              <Marker
                key={park.parkId}
                longitude={lon}
                latitude={lat}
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
                  <span
                    className={[
                      styles.face,
                      pickOrder && styles.selectedFace,
                      park.parkId === openParkId && styles.openFace,
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {pickOrder || ''}
                  </span>
                </button>
              </Marker>
            );
          })}
        </Map>
        {openPark && (
          <section
            className={styles.card}
            aria-label={nameOf(openPark)}
          >
            {openPark.image && (
              <img
                src={openPark.image}
                alt={nameOf(openPark)}
                className={styles.photo}
              />
            )}
            <div className={styles.cardBody}>
              <h3 className={styles.cardTitle}>{nameOf(openPark)}</h3>
              {openPark.state && (
                <p className={styles.cardState}>{openPark.state}</p>
              )}
              <button
                type='button'
                className={styles.cardAction}
                disabled={!isOpenParkSelected && !canAdd}
                onClick={() => onToggle(openPark.parkId)}
              >
                {isOpenParkSelected
                  ? 'Remove from Itinerary'
                  : 'Add to Itinerary'}
              </button>
              {!isOpenParkSelected && !canAdd && (
                <p className={styles.cardState}>
                  Pick a visit date to add parks
                </p>
              )}
            </div>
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
      {unpinned.length > 0 && (
        <section className={styles.unpinned}>
          <h3>Not on the map</h3>
          <ul>
            {unpinned.map((park) => (
              <li key={park.parkId}>{nameOf(park)}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

export default ParksMap;

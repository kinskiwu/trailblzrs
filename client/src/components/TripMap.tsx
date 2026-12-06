import { useEffect, useRef } from 'react';
import Map, { Layer, Source, type MapRef } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { extentOf } from '../lib/routeOutline';
import type { TripRoute } from '../types';
import {
  MINIVAN_BODY_PATH,
  MINIVAN_VIEW_BOX,
  MINIVAN_WHEELS,
  MINIVAN_WINDOW_PATH,
} from './minivanIcon';
import MapMarker from './MapMarker';
import styles from './TripMap.module.css';

export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const FIT_PADDING = { top: 48, right: 48, bottom: 80, left: 48 };
const ROUTE_LINE_WIDTH = 4;

export interface MapStop {
  parkId: string;
  name: string;
  lat: number;
  lon: number;
}

interface TripMapProps {
  route: TripRoute;
  parks: MapStop[];
  activeDay?: string;
}

type Bounds = [[number, number], [number, number]];

const tokenColor = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const boundsOf = (route: TripRoute, parks: MapStop[]): Bounds => {
  const points: [number, number][] = route.geometry.length
    ? route.geometry
    : [
        [route.start.lon, route.start.lat],
        [route.end.lon, route.end.lat],
        ...parks.map((park): [number, number] => [park.lon, park.lat]),
      ];
  const { minLon, maxLon, minLat, maxLat } = extentOf(points);
  return [
    [minLon, minLat],
    [maxLon, maxLat],
  ];
};

const TripMap = ({ route, parks, activeDay }: TripMapProps) => {
  const mapRef = useRef<MapRef>(null);
  const bounds = boundsOf(route, parks);
  const boundsKey = bounds.flat().join(',');
  const activeParkIds = new Set(
    route.days.find((day) => day.date === activeDay)?.parkIds,
  );

  useEffect(() => {
    mapRef.current?.fitBounds(bounds, { padding: FIT_PADDING, duration: 0 });
    // bounds is rebuilt every render; boundsKey is its value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundsKey]);

  return (
    <div className={styles.map}>
      <Map
        ref={mapRef}
        mapStyle={MAP_STYLE}
        initialViewState={{
          bounds,
          fitBoundsOptions: { padding: FIT_PADDING },
        }}
        cooperativeGestures
        style={{ width: '100%', height: '100%' }}
      >
        <Source
          id='route'
          type='geojson'
          data={{
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: route.geometry },
          }}
        >
          <Layer
            id='route-line'
            type='line'
            layout={{ 'line-join': 'round', 'line-cap': 'round' }}
            paint={{
              'line-color': tokenColor('--accent'),
              'line-width': ROUTE_LINE_WIDTH,
            }}
          />
        </Source>
        {parks.map((park, index) => (
          <MapMarker
            key={park.parkId}
            longitude={park.lon}
            latitude={park.lat}
          >
            <div
              role='img'
              aria-label={`Stop ${index + 1}: ${park.name}`}
              className={
                activeDay && activeParkIds.has(park.parkId)
                  ? styles.activeStop
                  : activeDay
                    ? styles.dimStop
                    : styles.stop
              }
            >
              {index + 1}
            </div>
          </MapMarker>
        ))}
        <MapMarker
          longitude={route.start.lon}
          latitude={route.start.lat}
        >
          <svg
            role='img'
            aria-label={`Start: ${route.start.label}`}
            viewBox={MINIVAN_VIEW_BOX}
            className={styles.minivan}
          >
            <path
              d={MINIVAN_BODY_PATH}
              className={styles.minivanBody}
            />
            <path
              d={MINIVAN_WINDOW_PATH}
              className={styles.minivanWindow}
            />
            {MINIVAN_WHEELS.map((wheel) => (
              <circle
                key={wheel.cx}
                {...wheel}
                className={styles.minivanWheel}
              />
            ))}
          </svg>
        </MapMarker>
      </Map>
    </div>
  );
};

export default TripMap;

import { useEffect } from 'react';
import { Polyline, useMap } from '@vis.gl/react-google-maps';
import { extentOf } from '../lib/routeOutline';
import type { TripRoute } from '../types';
import {
  MINIVAN_BODY_PATH,
  MINIVAN_VIEW_BOX,
  MINIVAN_WHEELS,
  MINIVAN_WINDOW_PATH,
} from './minivanIcon';
import MapCanvas from './MapCanvas';
import MapMarker from './MapMarker';
import styles from './TripMap.module.css';

const FIT_PADDING = { top: 48, right: 48, bottom: 80, left: 48 };
const MAX_VERTICAL_PADDING_SHARE = 0.3;
// Matches .map in TripMap.module.css, for when the map cannot measure itself.
const MAP_HEIGHT = 220;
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

const tokenColor = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const boundsOf = (
  route: TripRoute,
  parks: MapStop[],
): google.maps.LatLngBoundsLiteral => {
  const points: [number, number][] = route.geometry.length
    ? route.geometry
    : [
        [route.start.lon, route.start.lat],
        [route.end.lon, route.end.lat],
        ...parks.map((park): [number, number] => [park.lon, park.lat]),
      ];
  const { minLon, maxLon, minLat, maxLat } = extentOf(points);
  return { north: maxLat, south: minLat, east: maxLon, west: minLon };
};

const RouteLayer = ({ route, parks, activeDay }: TripMapProps) => {
  const map = useMap();
  const bounds = boundsOf(route, parks);
  const boundsKey = Object.values(bounds).join(',');
  const activeParkIds = new Set(
    route.days.find((day) => day.date === activeDay)?.parkIds,
  );

  useEffect(() => {
    if (!map) return;
    map.fitBounds(
      bounds,
      fitPaddingFor(map.getDiv().clientHeight || MAP_HEIGHT),
    );
    // bounds is rebuilt every render; boundsKey is its value
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [map, boundsKey]);

  return (
    <>
      <Polyline
        path={route.geometry.map(([lng, lat]) => ({ lat, lng }))}
        strokeColor={tokenColor('--accent')}
        strokeWeight={ROUTE_LINE_WIDTH}
      />
      {parks.map((park, index) => (
        <MapMarker
          key={park.parkId}
          lat={park.lat}
          lon={park.lon}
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
        lat={route.start.lat}
        lon={route.start.lon}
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
    </>
  );
};

const TripMap = (props: TripMapProps) => (
  <div className={styles.map}>
    <MapCanvas
      defaultBounds={{
        ...boundsOf(props.route, props.parks),
        padding: fitPaddingFor(MAP_HEIGHT),
      }}
      gestureHandling='cooperative'
      // Raster maps default to whole zoom levels, which can halve how much of the map the route fills.
      isFractionalZoomEnabled
    >
      <RouteLayer {...props} />
    </MapCanvas>
  </div>
);

export default TripMap;

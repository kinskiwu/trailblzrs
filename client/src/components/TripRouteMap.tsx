import { lazy, Suspense } from 'react';
import { useIsOnline } from '../lib/useIsOnline';
import { projectToBox } from '../lib/routeOutline';
import { useParksByIds } from '../queries/parks';
import type { TripRoute } from '../types';
import MapLoadBoundary from './MapLoadBoundary';
import { visitOrder } from './visitOrder';
import styles from './TripRouteMap.module.css';

const TripMap = lazy(() => import('./TripMap'));

const OUTLINE_BOX = { width: 320, height: 200, padding: 16 };

interface TripRouteMapProps {
  route: TripRoute;
  activeDay?: string;
}

const TripRouteMap = ({ route, activeDay: pickedDay }: TripRouteMapProps) => {
  const online = useIsOnline();
  const parkIds = visitOrder(route);
  const { data: storedParks = [] } = useParksByIds(parkIds);

  const parksById = new Map(storedParks.map((park) => [park.parkId, park]));
  const stops = parkIds.flatMap((parkId) => {
    const park = parksById.get(parkId);
    return park ? [{ parkId, name: park.name ?? parkId, park }] : [];
  });
  const mapStops = stops.flatMap(({ parkId, name, park }) => {
    const { latitude, longitude } = park.geolocation ?? {};
    return typeof latitude === 'number' && typeof longitude === 'number'
      ? [{ parkId, name, lat: latitude, lon: longitude }]
      : [];
  });

  const pickedRouteDay = route.days.find((day) => day.date === pickedDay);
  const activeDay = pickedRouteDay?.date;
  const activeParkIds = new Set(pickedRouteDay?.parkIds);
  const projected = projectToBox(
    [
      ...route.geometry,
      ...mapStops.map((stop): [number, number] => [stop.lon, stop.lat]),
    ],
    OUTLINE_BOX,
  );
  const outlinePoints = projected.slice(0, route.geometry.length);
  const stopPoints = projected.slice(route.geometry.length);

  const outline = (
    <div className={styles.outline}>
      <svg
        viewBox={`0 0 ${OUTLINE_BOX.width} ${OUTLINE_BOX.height}`}
        role='img'
        aria-label='Route outline'
      >
        <polyline
          className={styles.outlineLine}
          points={outlinePoints.map(({ x, y }) => `${x},${y}`).join(' ')}
        />
        {mapStops.map((stop, index) => (
          <circle
            key={stop.parkId}
            cx={stopPoints[index].x}
            cy={stopPoints[index].y}
            r={5}
            className={
              activeParkIds.has(stop.parkId)
                ? styles.outlineActiveStop
                : styles.outlineStop
            }
          />
        ))}
      </svg>
      <p>Map tiles need a connection</p>
      <ul className={styles.stopList}>
        {stops.map(({ parkId, name }, index) => (
          <li key={parkId}>
            {index + 1}. {name}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <section className={styles.section}>
      {online ? (
        <MapLoadBoundary fallback={outline}>
          <Suspense
            fallback={<div className={styles.loading}>Loading map...</div>}
          >
            <TripMap
              route={route}
              parks={mapStops}
              activeDay={activeDay}
            />
          </Suspense>
        </MapLoadBoundary>
      ) : (
        outline
      )}
    </section>
  );
};

export default TripRouteMap;

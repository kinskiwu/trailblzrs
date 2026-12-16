import { lazy, Suspense } from 'react';
import { useIsOnline } from '../lib/useIsOnline';
import { projectToBox } from '../lib/routeOutline';
import { useParksByIds } from '../queries/parks';
import type { StoredRoute, TripRoute } from '../types';
import LoadingSkeleton from './LoadingSkeleton';
import MapLoadBoundary from './MapLoadBoundary';
import { visitOrder } from '../lib/visitOrder';
import styles from './TripRouteMap.module.css';

const TripMap = lazy(() => import('./TripMap'));

const OUTLINE_BOX = { width: 320, height: 200, padding: 16 };

interface TripRouteMapProps {
  storedRoute: StoredRoute;
  route?: TripRoute;
  activeDay?: string;
}

const TripRouteMap = ({
  storedRoute,
  route,
  activeDay: pickedDay,
}: TripRouteMapProps) => {
  const online = useIsOnline();
  const parkIds = visitOrder(storedRoute);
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

  const pickedRouteDay = storedRoute.days.find((day) => day.date === pickedDay);
  const activeDayDate = pickedRouteDay?.date;
  const activeParkIds = new Set(pickedRouteDay?.parkIds);
  const stopPoints = projectToBox(
    mapStops.map((stop): [number, number] => [stop.lon, stop.lat]),
    OUTLINE_BOX,
  );

  const outline = (
    <div className={styles.outline}>
      <svg
        viewBox={`0 0 ${OUTLINE_BOX.width} ${OUTLINE_BOX.height}`}
        role='img'
        aria-label='Route outline'
      >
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
      <p>Map and drive times need a connection</p>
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
      {online && route ? (
        <MapLoadBoundary fallback={outline}>
          <Suspense
            fallback={
              <LoadingSkeleton
                variant='map'
                label='Loading the map'
              />
            }
          >
            <TripMap
              route={route}
              parks={mapStops}
              activeDay={activeDayDate}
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

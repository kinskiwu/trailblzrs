import { lazy, Suspense } from 'react';
import { useIsOnline } from '../lib/useIsOnline';
import { useParksByIds } from '../queries/parks';
import type { StoredRoute, TripRoute } from '../types';
import LoadingSkeleton from './LoadingSkeleton';
import { MapUnavailable } from './MapCanvas';
import MapLoadBoundary from './MapLoadBoundary';
import { visitOrder } from '../lib/visitOrder';

const TripMap = lazy(() => import('./TripMap'));

interface TripRouteMapProps {
  storedRoute: StoredRoute;
  route?: TripRoute;
  activeDay?: string;
  className?: string;
  /** True while the live route is still on its way. */
  routeLoading?: boolean;
}

const TripRouteMap = ({
  storedRoute,
  route,
  activeDay: pickedDay,
  className,
  routeLoading = false,
}: TripRouteMapProps) => {
  const online = useIsOnline();
  const parkIds = visitOrder(storedRoute);
  const { data: storedParks = [] } = useParksByIds(parkIds);

  const parksById = new Map(storedParks.map((park) => [park.parkId, park]));
  const mapStops = parkIds.flatMap((parkId) => {
    const park = parksById.get(parkId);
    const { latitude, longitude } = park?.geolocation ?? {};
    return typeof latitude === 'number' && typeof longitude === 'number'
      ? [{ parkId, name: park?.name ?? parkId, lat: latitude, lon: longitude }]
      : [];
  });
  const activeDayDate = storedRoute.days.find(
    (day) => day.date === pickedDay,
  )?.date;

  const loadingMap = (
    <LoadingSkeleton
      variant='map'
      label='Loading the map'
    />
  );

  return (
    <section className={className}>
      <MapLoadBoundary fallback={<MapUnavailable />}>
        {online && route ? (
          <Suspense fallback={loadingMap}>
            <TripMap
              route={route}
              parks={mapStops}
              activeDay={activeDayDate}
            />
          </Suspense>
        ) : online && routeLoading ? (
          loadingMap
        ) : (
          <MapUnavailable />
        )}
      </MapLoadBoundary>
    </section>
  );
};

export default TripRouteMap;

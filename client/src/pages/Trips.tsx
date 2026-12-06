import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router';
import Accordion from '../components/Accordion';
import ExportMenu from '../components/ExportMenu';
import TripRouteMap from '../components/TripRouteMap';
import TripList from '../components/TripList';
import { visitOrder } from '../components/visitOrder';
import { useTripDraft } from '../contexts/TripDraftContext';
import { toExportStops } from '../lib/exportTrip';
import { isNetworkError } from '../lib/isNetworkError';
import { useIsOnline } from '../lib/useIsOnline';
import { useParksByIds } from '../queries/parks';
import { useTrip } from '../queries/trips';

const Trips = () => {
  const { tripId: routeTripId } = useParams();
  const navigate = useNavigate();
  const { setCurrentTripId, startEditing } = useTripDraft();
  const online = useIsOnline();

  useEffect(() => {
    if (routeTripId) {
      setCurrentTripId(routeTripId);
    }
  }, [routeTripId, setCurrentTripId]);

  const { data, isPending, error } = useTrip(routeTripId ?? null);
  const tripDetails = data?.tripDetails ?? [];
  const routeParkIds = data?.route ? visitOrder(data.route) : [];
  const {
    data: routeParks = [],
    isLoading: loadingParks,
    isError: parksFailed,
  } = useParksByIds(routeParkIds);

  // Calculate trip date range
  const dates = tripDetails.map((d) => new Date(d.date).getTime());
  const startDate = dates.length ? new Date(Math.min(...dates)) : null;
  const endDate = dates.length ? new Date(Math.max(...dates)) : null;

  if (!routeTripId) return <TripList />;

  if (error && !data) {
    return online && !isNetworkError(error) ? (
      <div className='error'>Failed to load trip: {error.message}</div>
    ) : (
      <div>
        This trip hasn&apos;t been opened on this device yet. Connect to load
        it.
      </div>
    );
  }

  return isPending ? (
    <div>Loading...</div>
  ) : (
    <div>
      {!online && (
        <p role='status'>
          Offline: showing the last copy loaded on this device
        </p>
      )}
      <h2 className='page-title'>
        <span className='icon'>🗓️</span> Your Itinerary
      </h2>
      {startDate && endDate && (
        <div className='date-display'>
          <span>
            Trip Dates: {startDate.toDateString()} - {endDate.toDateString()}
          </span>
        </div>
      )}
      {data?.route && <TripRouteMap route={data.route} />}
      <Accordion
        tripDetails={tripDetails}
        driveDays={data?.route?.days}
      />
      {data && (
        <button
          onClick={() => {
            startEditing(data);
            navigate('/parks');
          }}
        >
          Edit trip
        </button>
      )}
      {tripDetails.length > 0 && (
        <ExportMenu
          tripId={routeTripId}
          trip={tripDetails}
          route={loadingParks || parksFailed ? undefined : data?.route}
          stops={toExportStops(routeParkIds, routeParks)}
        />
      )}
    </div>
  );
};

export default Trips;

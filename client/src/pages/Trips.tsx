import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router';
import Accordion from '../components/Accordion';
import ExportButton from '../components/ExportButton';
import TripRouteMap from '../components/TripRouteMap';
import TripList from '../components/TripList';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useTrip } from '../queries/trips';

const Trips = () => {
  const { tripId: routeTripId } = useParams();
  const navigate = useNavigate();
  const { setCurrentTripId, startEditing } = useTripDraft();

  useEffect(() => {
    if (routeTripId) {
      setCurrentTripId(routeTripId);
    }
  }, [routeTripId, setCurrentTripId]);

  const { data, isPending, error } = useTrip(routeTripId ?? null);
  const tripDetails = data?.tripDetails ?? [];

  // Calculate trip date range
  const dates = tripDetails.map((d) => new Date(d.date).getTime());
  const startDate = dates.length ? new Date(Math.min(...dates)) : null;
  const endDate = dates.length ? new Date(Math.max(...dates)) : null;

  if (!routeTripId) return <TripList />;

  if (error && !data) {
    return <div className='error'>Failed to load trip: {error.message}</div>;
  }

  return isPending ? (
    <div>Loading...</div>
  ) : (
    <div>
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
      <Accordion tripDetails={tripDetails} />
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
      <ExportButton />
    </div>
  );
};

export default Trips;

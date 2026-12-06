import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router';
import Accordion from '../components/Accordion';
import ExportButton from '../components/ExportButton';
import TripRouteMap from '../components/TripRouteMap';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useTrip } from '../queries/trips';

const Trips = () => {
  const { tripId: routeTripId } = useParams();
  const navigate = useNavigate();
  const { currentTripId, setCurrentTripId } = useTripDraft();

  useEffect(() => {
    // If there's a tripId in the URL, update the draft
    if (routeTripId) {
      setCurrentTripId(routeTripId);
    }
    // If there's no tripId in the URL but there is one in the draft, redirect
    else if (currentTripId) {
      navigate(`/trips/${currentTripId}`);
    }
  }, [routeTripId, currentTripId, navigate, setCurrentTripId]);

  const activeTrip = routeTripId ?? currentTripId;
  const { data, isPending, error } = useTrip(activeTrip);
  const tripDetails = data?.tripDetails ?? [];

  // Calculate trip date range
  const dates = tripDetails.map((d) => new Date(d.date).getTime());
  const startDate = dates.length ? new Date(Math.min(...dates)) : null;
  const endDate = dates.length ? new Date(Math.max(...dates)) : null;

  if (!activeTrip) {
    return (
      <div className='error'>
        No trip ID provided. Please create a trip from the Parks page.
      </div>
    );
  }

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
      <ExportButton />
    </div>
  );
};

export default Trips;

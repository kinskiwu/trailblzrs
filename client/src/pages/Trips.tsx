import { useParams } from 'react-router';
import TripList from '../components/TripList';
import Itinerary from './Itinerary';

const Trips = () => {
  const { tripId } = useParams();
  return tripId ? (
    <Itinerary
      key={tripId}
      tripId={tripId}
    />
  ) : (
    <TripList />
  );
};

export default Trips;

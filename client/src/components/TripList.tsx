import { Link } from 'react-router';
import { useIsOnline } from '../lib/useIsOnline';
import { usePrefetchTrips, useTripList } from '../queries/trips';

const TripList = () => {
  const { data, isPending, error } = useTripList();
  usePrefetchTrips(data?.map((trip) => trip.tripId) ?? [], useIsOnline());

  if (error && !data) {
    return <div className='error'>Failed to load trips: {error.message}</div>;
  }
  if (isPending) return <div>Loading...</div>;

  if (!data.length) {
    return (
      <div>
        <p>No trips yet</p>
        <Link to='/parks'>Pick some parks</Link>
      </div>
    );
  }

  return (
    <div>
      <h2 className='page-title'>
        <span className='icon'>📋</span> Your Trips
      </h2>
      <ul>
        {data.map((trip) => (
          <li key={trip.tripId}>
            <Link to={`/trips/${trip.tripId}`}>
              {trip.startDate} to {trip.endDate}: {trip.parkCount}{' '}
              {trip.parkCount === 1 ? 'park' : 'parks'}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default TripList;

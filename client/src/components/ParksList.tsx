import ParkCard from './ParkCard';
import Pagination from './Pagination';
import { sortParks, useParksFilters, useParksPage } from '../queries/parks';

const ParksList = () => {
  const { page, state, sortBy } = useParksFilters();
  const { data, isPending, isError } = useParksPage({ page, state });

  if (isError && !data)
    return <div className='error'>Failed to load parks. Please try again.</div>;

  return isPending ? (
    <div className='loader'>Loading...</div>
  ) : (
    <>
      <div className='park-list'>
        {sortParks(data, sortBy).map((park) => (
          <ParkCard
            key={park.parkId}
            park={park}
          />
        ))}
      </div>
      <Pagination />
    </>
  );
};

export default ParksList;

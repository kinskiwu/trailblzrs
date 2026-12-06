import { useParksFilters } from '../queries/parks';

const Pagination = () => {
  const { page, setPage } = useParksFilters();

  // Moves to next page & fetching new parks
  const handleNextPage = () => {
    setPage(page + 1);
  };

  //  Moves to previous page & fetching new parks
  const handlePrevPage = () => {
    if (page > 1) {
      setPage(page - 1);
    }
  };

  return (
    <div className='pagination'>
      <button
        className='page-button'
        onClick={handlePrevPage}
        disabled={page === 1} // disabled if already on first page
      >
        &lt;
      </button>
      <span className='page-number'>Page {page}</span>
      <button
        className='page-button'
        onClick={handleNextPage}
      >
        &gt;
      </button>
    </div>
  );
};

export default Pagination;

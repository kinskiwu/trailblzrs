import { useParksFilters } from '../hooks/useParksFilters';
import { IconBack } from './icons';
import styles from './Pagination.module.css';

const Pagination = ({ pageCount }: { pageCount: number }) => {
  const { page, setPage } = useParksFilters();

  return (
    <nav
      className={styles.pagination}
      aria-label='Pages'
    >
      <button
        type='button'
        className={styles.step}
        aria-label='Previous page'
        onClick={() => setPage(page - 1)}
        disabled={page === 1}
      >
        <IconBack />
      </button>
      <span className={styles.page}>
        Page {page} of {Math.max(pageCount, 1)}
      </span>
      <button
        type='button'
        className={`${styles.step} ${styles.next}`}
        aria-label='Next page'
        onClick={() => setPage(page + 1)}
        disabled={page >= pageCount}
      >
        <IconBack />
      </button>
    </nav>
  );
};

export default Pagination;

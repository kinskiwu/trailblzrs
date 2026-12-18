import { useRef } from 'react';
import { useCurrentParks } from '../hooks/useCurrentParks';
import { useNearMe, type NearMeStatus } from '../contexts/NearMeContext';
import { useParksFilters } from '../hooks/useParksFilters';
import { activeFilterCount, NO_PARK_FILTERS } from '../lib/parkFilters';
import { IconPin } from './icons';
import ParksSort from './ParksSort';
import styles from './ParksSummary.module.css';

const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? '' : 's'}`;

const NEAR_ME_NOTICES: Record<NearMeStatus, string> = {
  idle: '',
  locating: 'Finding your location…',
  denied:
    'Location is off for this site. Allow location in your browser settings, then pick Nearest to me again.',
  unavailable:
    "We couldn't find your location. Check that location services are on, then try again.",
};

const Dot = () => (
  <span
    className={styles.dot}
    aria-hidden='true'
  >
    ·
  </span>
);

const ParksSummary = () => {
  const { filters, query, setFilters } = useParksFilters();
  const { data, isPlaceholderData } = useCurrentParks();
  const total = isPlaceholderData ? undefined : data?.total;
  const summaryRef = useRef<HTMLParagraphElement>(null);
  const filterCount = activeFilterCount(filters);
  const { status } = useNearMe();

  const clear = () => {
    setFilters({ ...NO_PARK_FILTERS, q: query });
    summaryRef.current?.focus();
  };

  return (
    <>
      <div className={styles.summary}>
        <p
          ref={summaryRef}
          tabIndex={-1}
          data-list-top
          className={styles.text}
        >
          <span
            role='status'
            className={styles.counts}
          >
            {total !== undefined && <span>{plural(total, 'park')}</span>}
            {total !== undefined && filterCount > 0 && <Dot />}
            {filterCount > 0 && <span>{plural(filterCount, 'filter')}</span>}
          </span>
          {filterCount > 0 && (
            <>
              <Dot />
              <button
                type='button'
                className={styles.clear}
                aria-label='Clear all filters'
                onClick={clear}
              >
                Clear
              </button>
            </>
          )}
        </p>
        <ParksSort />
      </div>
      <p
        role='status'
        className={styles.notice}
      >
        {NEAR_ME_NOTICES[status] && (
          <>
            <IconPin />
            <span>{NEAR_ME_NOTICES[status]}</span>
          </>
        )}
      </p>
    </>
  );
};

export default ParksSummary;

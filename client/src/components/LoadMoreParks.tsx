import { useEffect, useRef, type RefObject } from 'react';
import { useInView } from 'react-intersection-observer';
import { PARKS_PAGE_SIZE } from '../api/ParksApi';
import ErrorNotice from './ErrorNotice';
import styles from './LoadMoreParks.module.css';

// Pages that load on their own; the next ones wait for the "Show more" button.
export const AUTO_LOAD_PAGES = 3;

// Starts the next page about one screen before the list ends.
const PRELOAD_MARGIN = '0px 0px 800px 0px';

interface LoadMoreParksProps {
  loaded: number;
  total: number;
  pagesLoaded: number;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isLoadMoreError: boolean;
  error: unknown;
  onLoadMore: () => unknown;
}

const LoadMoreParks = ({
  loaded,
  total,
  pagesLoaded,
  hasNextPage,
  isFetchingNextPage,
  isLoadMoreError,
  error,
  onLoadMore,
}: LoadMoreParksProps) => {
  const loadsItself = pagesLoaded < AUTO_LOAD_PAGES;
  const isWatching = hasNextPage && loadsItself && !isLoadMoreError;
  const { ref: sentinelRef, inView } = useInView({
    rootMargin: PRELOAD_MARGIN,
    skip: !isWatching,
  });
  const targetRef = useRef<HTMLElement>(null);
  const wantsFocusRef = useRef(false);

  useEffect(() => {
    if (isWatching && inView && !isFetchingNextPage) void onLoadMore();
  }, [isWatching, inView, isFetchingNextPage, pagesLoaded, onLoadMore]);

  // A pressed control can be replaced by the next state (end line, error notice). Focus moves to the replacement only if nothing else took focus meanwhile.
  useEffect(() => {
    if (!wantsFocusRef.current || isFetchingNextPage) return;
    wantsFocusRef.current = false;
    if (document.activeElement === document.body) targetRef.current?.focus();
  }, [isFetchingNextPage, isLoadMoreError, hasNextPage, pagesLoaded]);

  const loadOnPress = () => {
    if (isFetchingNextPage) return;
    wantsFocusRef.current = true;
    void onLoadMore();
  };

  const nextCount = Math.min(PARKS_PAGE_SIZE, total - loaded);

  return (
    <>
      <p
        role='status'
        className={styles.announcement}
      >
        {pagesLoaded > 1 ? `Showing ${loaded} of ${total} parks` : ''}
      </p>
      {isLoadMoreError ? (
        <div
          ref={targetRef as RefObject<HTMLDivElement>}
          tabIndex={-1}
          data-list-end
          className={styles.notice}
        >
          <ErrorNotice
            subject='more parks'
            error={error}
            onRetry={loadOnPress}
            retryDisabled={isFetchingNextPage}
            ownsRetryFocus={false}
          />
        </div>
      ) : hasNextPage && loadsItself ? (
        <>
          <div
            ref={sentinelRef}
            data-list-end
            className={styles.sentinel}
          />
          {isFetchingNextPage && (
            <p className={styles.note}>Loading more parks…</p>
          )}
        </>
      ) : hasNextPage ? (
        <div className={styles.more}>
          <p className={styles.note}>{`${loaded} of ${total} parks`}</p>
          <button
            ref={targetRef as RefObject<HTMLButtonElement>}
            type='button'
            data-list-end
            className={styles.button}
            aria-disabled={isFetchingNextPage}
            onClick={loadOnPress}
          >
            {`Show ${nextCount} more`}
          </button>
        </div>
      ) : (
        pagesLoaded > 1 && (
          <p
            ref={targetRef as RefObject<HTMLParagraphElement>}
            tabIndex={-1}
            data-list-end
            className={`${styles.note} ${styles.end}`}
          >
            {`That's all ${total} parks`}
          </p>
        )
      )}
    </>
  );
};

export default LoadMoreParks;

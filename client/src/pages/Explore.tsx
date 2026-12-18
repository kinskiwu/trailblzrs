import { useState, type Ref } from 'react';
import { Link } from 'react-router';
import FilterChipRow from '../components/FilterChipRow';
import { IconBag } from '../components/icons';
import ParksList from '../components/ParksList';
import ParksMapView from '../components/ParksMapView';
import ParksSearch from '../components/ParksSearch';
import AccountSheet from '../components/AccountSheet';
import ParksSort from '../components/ParksSort';
import ParksViewButton from '../components/ParksViewButton';
import TripTray from '../components/TripTray';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useExploreView, type ParksView } from '../hooks/useExploreView';
import { firstName } from '../lib/firstName';
import { usePageHeading } from '../lib/usePageHeading';
import { useIsDark } from '../lib/useIsDark';
import { useSession } from '../queries/auth';
import styles from './Explore.module.css';

const PAGE_TITLES: Record<ParksView, string> = {
  list: 'Explore parks',
  map: 'Park map',
};

const Greeting = ({ headingRef }: { headingRef: Ref<HTMLHeadingElement> }) => {
  const { data: user } = useSession();
  const name = firstName(user?.name ?? '');

  return (
    <h1
      ref={headingRef}
      tabIndex={-1}
      className={styles.title}
    >
      {name ? `Where to, ${name}?` : 'Where to?'}
    </h1>
  );
};

const Explore = () => {
  const isDark = useIsDark();
  const { view } = useExploreView();
  const { pickedParkIds } = useTripDraft();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const headingRef = usePageHeading(PAGE_TITLES[view]);

  const search = (
    <ParksSearch
      filtersOpen={filtersOpen}
      onFiltersOpenChange={setFiltersOpen}
    />
  );

  if (view === 'map')
    return (
      <div
        className={`${styles.mapScreen} ${pickedParkIds.length ? styles.withTray : ''}`}
      >
        <h1
          ref={headingRef}
          tabIndex={-1}
          className={styles.visuallyHidden}
        >
          {PAGE_TITLES.map}
        </h1>
        <ParksMapView />
        <div className={styles.overlay}>
          <div className={styles.searchRow}>
            {search}
            <AccountSheet />
          </div>
          <div className={styles.listButton}>
            <ParksViewButton />
          </div>
        </div>
        <TripTray />
      </div>
    );

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <img
            className={styles.logo}
            src={
              isDark ? '/icons/logo-dark-96.png' : '/icons/logo-light-96.png'
            }
            width={48}
            height={48}
            alt='Trailblzrs'
          />
          <Greeting headingRef={headingRef} />
        </div>
        <nav
          className={styles.shortcuts}
          aria-label='Shortcuts'
        >
          <Link
            to='/trips'
            className={styles.shortcut}
            aria-label='My trips'
          >
            <IconBag />
          </Link>
          <AccountSheet />
        </nav>
      </header>
      {search}
      <div className={styles.filters}>
        <ParksSort />
        <FilterChipRow />
      </div>
      <ParksList />
      <div
        className={`${styles.mapButton} ${pickedParkIds.length ? styles.aboveTray : ''}`}
        data-hide-while-typing
      >
        <ParksViewButton />
      </div>
      <TripTray />
    </div>
  );
};

export default Explore;

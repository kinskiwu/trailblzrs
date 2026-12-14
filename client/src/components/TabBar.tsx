import type { ComponentType } from 'react';
import { Link, useLocation } from 'react-router';
import { useTripDraft } from '../contexts/TripDraftContext';
import { activeTab } from '../lib/activeTab';
import { IconHome, IconRoute, IconBag } from './icons';
import styles from './TabBar.module.css';

const TABS: { to: string; label: string; Icon: ComponentType }[] = [
  { to: '/', label: 'Explore', Icon: IconHome },
  { to: '/plan', label: 'Plan', Icon: IconRoute },
  { to: '/trips', label: 'Trips', Icon: IconBag },
];

// A screen's own bottom action replaces the tab bar on phones.
const ALWAYS_DOCKED = /^\/(plan|trips\/[^/]+)\/?$/;
const EXPLORE = /^\/(parks|map)?\/?$/;

const hasBottomAction = (pathname: string, pickCount: number) =>
  ALWAYS_DOCKED.test(pathname) || (EXPLORE.test(pathname) && pickCount > 0);

const TabBar = () => {
  const { pathname, search } = useLocation();
  const { parkSelections } = useTripDraft();
  return (
    <nav
      className={
        hasBottomAction(pathname, parkSelections.length)
          ? `${styles.bar} ${styles.phoneHidden}`
          : styles.bar
      }
      aria-label='Main'
    >
      {TABS.map(({ to, label, Icon }) => (
        <Link
          key={to}
          to={{ pathname: to, search: to === '/' ? search : '' }}
          className={styles.tab}
          aria-current={activeTab(pathname) === to ? 'page' : undefined}
        >
          <Icon />
          <span className={styles.caption}>{label}</span>
        </Link>
      ))}
    </nav>
  );
};

export default TabBar;

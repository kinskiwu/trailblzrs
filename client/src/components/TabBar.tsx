import type { ComponentType } from 'react';
import { Link, useLocation } from 'react-router';
import { IconHome, IconMap, IconRoute, IconBag } from './icons';
import styles from './TabBar.module.css';

const TABS: { to: string; label: string; Icon: ComponentType }[] = [
  { to: '/', label: 'Home', Icon: IconHome },
  { to: '/map', label: 'Map', Icon: IconMap },
  { to: '/plan', label: 'Plan', Icon: IconRoute },
  { to: '/trips', label: 'Trips', Icon: IconBag },
];

// These screens end in their own bottom action, which replaces the tab bar on phones.
const HAS_BOTTOM_ACTION = /^\/(parks|plan|trips\/[^/]+)?\/?$/;

const TabBar = () => {
  const { pathname } = useLocation();
  return (
    <nav
      className={
        HAS_BOTTOM_ACTION.test(pathname)
          ? `${styles.bar} ${styles.phoneHidden}`
          : styles.bar
      }
      aria-label='Main'
    >
      {TABS.map(({ to, label, Icon }) => (
        <Link
          key={to}
          to={to}
          className={styles.tab}
          aria-current={pathname === to ? 'page' : undefined}
        >
          <Icon />
          <span className={styles.caption}>{label}</span>
        </Link>
      ))}
    </nav>
  );
};

export default TabBar;

import type { ComponentType } from 'react';
import { Link, useLocation } from 'react-router';
import { activeTab } from '../lib/activeTab';
import { IconPaw, IconHeart, IconBag } from './icons';
import styles from './TabBar.module.css';

const TABS: { to: string; label: string; Icon: ComponentType }[] = [
  { to: '/', label: 'Explore', Icon: IconPaw },
  { to: '/saved', label: 'Saved', Icon: IconHeart },
  { to: '/trips', label: 'Trips', Icon: IconBag },
];

const TabBar = () => {
  const { pathname, search } = useLocation();
  return (
    <nav
      className={styles.bar}
      aria-label='Main'
      data-hide-while-typing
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

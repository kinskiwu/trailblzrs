import { useLayoutEffect } from 'react';
import banner1440 from '../assets/landing/banner-1440.webp';
import banner2172 from '../assets/landing/banner-2172.webp';
import DemoTripCard from '../components/landing/DemoTripCard';
import LandingFooter from '../components/landing/LandingFooter';
import RouteStops from '../components/landing/RouteStops';
import SignInPanel from '../components/landing/SignInPanel';
import { usePageHeading } from '../lib/usePageHeading';
import styles from './Landing.module.css';

const NAME = 'Trailblzrs';
const LEDE =
  "Pick parks, set how far you'll drive each day, and get a day-by-day route with weather and fuel cost.";

const Landing = () => {
  const headingRef = usePageHeading(NAME);

  // AuthGate swaps in the app without a navigation, so the app would keep this page's scroll.
  useLayoutEffect(() => () => window.scrollTo(0, 0), []);

  return (
    <main className={styles.page}>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className={styles.hidden}
      >
        {NAME}
      </h1>
      <img
        className={styles.banner}
        src={banner1440}
        srcSet={`${banner1440} 1440w, ${banner2172} 2172w`}
        sizes='(min-width: 1440px) 1440px, 100vw'
        alt='A family loads a van while their three cats pick the route.'
        width={2172}
        height={724}
      />
      <div className={styles.hero}>
        <div>
          <h2 className={styles.headline}>
            Pack the van. <em>The cats</em> are coming.
          </h2>
          <p className={styles.lede}>{LEDE}</p>
        </div>
        <div className={styles.card}>
          <SignInPanel />
        </div>
      </div>
      <div className={styles.stops}>
        <RouteStops />
        <DemoTripCard />
      </div>
      <LandingFooter />
    </main>
  );
};

export default Landing;

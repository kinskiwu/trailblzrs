import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import banner1440 from '../assets/landing/banner-1440.webp';
import banner2172 from '../assets/landing/banner-2172.webp';
import Sheet from '../components/Sheet';
import DemoTripCard from '../components/landing/DemoTripCard';
import LandingFooter from '../components/landing/LandingFooter';
import PhoneHero from '../components/landing/PhoneHero';
import RouteStops from '../components/landing/RouteStops';
import SignInPanel, { WELCOME_TITLE } from '../components/landing/SignInPanel';
import { PHONE_QUERY, useMediaQuery } from '../lib/useMediaQuery';
import { usePageHeading } from '../lib/usePageHeading';
import styles from './Landing.module.css';

const NAME = 'Trailblzrs';
const LEDE =
  "Pick parks, set how far you'll drive each day, and get a day-by-day route with weather and fuel cost.";

const Landing = () => {
  const headingRef = usePageHeading(NAME);
  const { pathname } = useLocation();
  const phone = useMediaQuery(PHONE_QUERY);
  const [sheetOpen, setSheetOpen] = useState(
    () =>
      pathname !== '/' ||
      window.matchMedia('(display-mode: standalone)').matches,
  );
  const [seenPathname, setSeenPathname] = useState(pathname);
  if (pathname !== seenPathname) {
    setSeenPathname(pathname);
    if (pathname === '/') setSheetOpen(false);
  }
  if (!phone && sheetOpen) setSheetOpen(false);
  const stopsRef = useRef<HTMLDivElement>(null);
  const openSheet = () => setSheetOpen(true);

  // AuthGate swaps in the app without a navigation, so the app would keep this page's scroll.
  useLayoutEffect(() => () => window.scrollTo(0, 0), []);

  const title = (
    <h1
      ref={headingRef}
      tabIndex={-1}
      className={phone ? undefined : styles.hidden}
    >
      {NAME}
    </h1>
  );
  const demo = <DemoTripCard />;

  return (
    <main className={styles.page}>
      {phone ? (
        <PhoneHero
          title={title}
          onSignIn={openSheet}
        />
      ) : (
        <>
          {title}
          <img
            className={styles.banner}
            src={banner1440}
            srcSet={`${banner1440} 1440w, ${banner2172} 2172w`}
            sizes='(min-width: 1440px) 1440px, 100vw'
            alt='A family loads a van while their three cats pick the route.'
            width={2172}
            height={724}
          />
        </>
      )}
      <div className={styles.hero}>
        <div>
          <h2 className={styles.headline}>
            Pack the van. <em>The cats</em> are coming.
          </h2>
          <p className={styles.lede}>{LEDE}</p>
        </div>
        {phone ? (
          <div className={styles.actions}>
            <button
              type='button'
              className={styles.primary}
              onClick={openSheet}
            >
              Sign in
            </button>
            <button
              type='button'
              className={styles.ghost}
              onClick={() => stopsRef.current?.scrollIntoView()}
            >
              Take the tour
            </button>
          </div>
        ) : (
          <div className={styles.card}>
            <SignInPanel />
          </div>
        )}
      </div>
      <div
        ref={stopsRef}
        className={styles.stops}
      >
        <RouteStops firstStopExtra={phone ? demo : undefined} />
        {!phone && demo}
      </div>
      <LandingFooter />
      {phone && sheetOpen && (
        <Sheet
          title={WELCOME_TITLE}
          closeLabel='Close'
          onClose={() => setSheetOpen(false)}
        >
          <SignInPanel showTitle={false} />
        </Sheet>
      )}
    </main>
  );
};

export default Landing;

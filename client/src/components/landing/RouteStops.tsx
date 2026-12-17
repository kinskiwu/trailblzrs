import type { ReactNode } from 'react';
import CatPortrait, { type CatName, catName } from './CatPortrait';
import styles from './RouteStops.module.css';

const STOPS: readonly { title: string; text: string; cat: CatName }[] = [
  {
    title: 'Try a Utah loop',
    text: 'Tap parks and watch days, miles and fuel change. Sample data, no account.',
    cat: 'driver',
  },
  {
    title: 'Read a park before you pick it',
    text: 'Photos, alerts and the forecast for your day.',
    cat: 'map',
  },
  {
    title: 'Keep every trip',
    text: 'Offline reading, sharing, GPX and calendar export.',
    cat: 'bed',
  },
];

type Props = { firstStopExtra?: ReactNode };

const RouteStops = ({ firstStopExtra }: Props) => (
  <ol className={styles.route}>
    {STOPS.map(({ title, text, cat }, index) => (
      <li
        key={title}
        className={styles.stop}
      >
        <span className={styles.marker}>
          <CatPortrait
            cat={cat}
            size='sm'
            decorative
          />
        </span>
        <p className={styles.cat}>{catName(cat)}</p>
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.text}>{text}</p>
        {index === 0 && firstStopExtra}
      </li>
    ))}
  </ol>
);

export default RouteStops;

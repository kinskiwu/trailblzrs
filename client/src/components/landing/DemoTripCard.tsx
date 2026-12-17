import { useState } from 'react';
import {
  DEMO_PARKS,
  DEMO_START_PICKS,
  demoTrip,
  type DemoParkId,
} from '../../lib/demoTrip';
import { IconPaw } from '../icons';
import styles from './DemoTripCard.module.css';

const TITLE = 'Sample Utah loop from Las Vegas';
const EMPTY = 'Pick a park to start';

const toggled = (picked: ReadonlySet<DemoParkId>, id: DemoParkId) => {
  const next = new Set(picked);
  if (!next.delete(id)) next.add(id);
  return next;
};

const DemoTripCard = () => {
  const [picked, setPicked] = useState<ReadonlySet<DemoParkId>>(
    () => new Set(DEMO_START_PICKS),
  );
  const trip = demoTrip(picked);
  const figures = trip && [
    { label: 'Days on the road', value: String(trip.days), id: 'days' },
    {
      label: 'Miles',
      value: trip.miles.toLocaleString('en-US'),
      id: 'miles',
    },
    { label: 'Fuel estimate', value: `$${trip.fuelDollars}`, id: 'fuel' },
  ];

  return (
    <section
      className={styles.card}
      aria-label={TITLE}
    >
      <ul className={styles.chips}>
        {DEMO_PARKS.map(({ id, name }) => (
          <li key={id}>
            <button
              type='button'
              className={styles.chip}
              aria-pressed={picked.has(id)}
              onClick={() => setPicked((prev) => toggled(prev, id))}
            >
              {picked.has(id) && (
                <IconPaw
                  width={14}
                  height={14}
                  aria-hidden='true'
                />
              )}
              {name}
            </button>
          </li>
        ))}
      </ul>
      {figures ? (
        <dl className={styles.figures}>
          {figures.map(({ label, value, id }) => (
            <div
              key={id}
              className={styles.figure}
            >
              <dt className={styles.label}>{label}</dt>
              <dd
                key={value}
                className={styles.value}
                data-testid={`demo-${id}`}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className={styles.empty}>{EMPTY}</p>
      )}
      <p className={styles.sample}>Sample data</p>
    </section>
  );
};

export default DemoTripCard;

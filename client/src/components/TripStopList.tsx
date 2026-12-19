import { Fragment } from 'react';
import { npsImageUrl } from '../lib/npsImage';
import { arrivalDrive, finalLegLabel } from '../lib/routeDrives';
import { formatDay } from '../lib/tripLabel';
import type { DatedTripDay, Park, TripRoute } from '../types';
import DriveLeg from './DriveLeg';
import styles from './TripStopList.module.css';

// The thumbnail is 104 px wide; 216 px covers it at 2x.
const THUMB_IMAGE_WIDTH = 216;

interface TripStopListProps {
  days: DatedTripDay[];
  route?: TripRoute;
  parks: Map<string, Park>;
  parkIds: string[];
  lastDate: string;
  onOpenDay: (dayIndex: number) => void;
}

const highLow = (day: DatedTripDay, parkId: string) => {
  const forecast = day.forecastDetails.find((f) => f.parkId === parkId);
  return forecast?.high != null && forecast.low != null
    ? `${forecast.high}° / ${forecast.low}°`
    : undefined;
};

const Endpoint = ({ children }: { children: string }) => (
  <li
    className={styles.endpoint}
    role='presentation'
  >
    <span
      className={styles.dot}
      aria-hidden='true'
    />
    {children}
  </li>
);

/** Each park once per visit in route order, numbered like the map pins, with the drive into it above. Without per-park legs, the day's drive sits above its first park. */
const TripStopList = ({
  days,
  route,
  parks,
  parkIds,
  lastDate,
  onOpenDay,
}: TripStopListProps) => (
  <ol
    aria-label='Stops'
    className={styles.list}
  >
    {route && days[0] && (
      <Endpoint>{`Leave ${route.start.label} · ${formatDay(days[0].date)}`}</Endpoint>
    )}
    {days.map((day, dayIndex) =>
      day.parkDetails.map((park, parkIndex) => {
        const drive = route?.legs
          ? route.legs[parkIds.indexOf(park.parkId)]
          : parkIndex === 0 && arrivalDrive(route, day.date);
        const image = parks.get(park.parkId)?.image;
        const weather = highLow(day, park.parkId);
        return (
          <Fragment key={`${day.date}-${park.parkId}`}>
            {drive && <DriveLeg drive={drive} />}
            <li className={styles.item}>
              <button
                type='button'
                className={styles.card}
                aria-label={`Stop ${parkIds.indexOf(park.parkId) + 1}: ${park.parkName}, Day ${dayIndex + 1}, ${formatDay(day.date)}`}
                onClick={() => onOpenDay(dayIndex)}
              >
                <span className={styles.photo}>
                  {image && (
                    <img
                      src={npsImageUrl(image, THUMB_IMAGE_WIDTH)}
                      alt=''
                      loading='lazy'
                      decoding='async'
                    />
                  )}
                  <span className={styles.number}>
                    {parkIds.indexOf(park.parkId) + 1}
                  </span>
                </span>
                <span className={styles.text}>
                  <b>{park.parkName}</b>
                  <span>{`Day ${dayIndex + 1} · ${formatDay(day.date)}`}</span>
                  {weather && <span className={styles.chip}>{weather}</span>}
                </span>
              </button>
            </li>
          </Fragment>
        );
      }),
    )}
    {route?.finalLeg && (
      <>
        <DriveLeg
          drive={route.finalLeg}
          label={finalLegLabel(route)}
        />
        <Endpoint>
          {`${route.roundTrip ? 'Back in' : 'Arrive in'} ${route.end.label} · ${formatDay(lastDate)}`}
        </Endpoint>
      </>
    )}
  </ol>
);

export default TripStopList;

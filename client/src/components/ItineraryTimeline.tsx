import { DAY_RATING_LABELS, feelsLikeF, rateDay } from '../lib/dayRating';
import { formatDriveTime } from '../lib/formatDriveTime';
import { keepTogether } from '../lib/keepTogether';
import { npsImageUrl } from '../lib/npsImage';
import { arrivalDrive, finalLegLabel } from '../lib/routeDrives';
import { formatDay } from '../lib/tripLabel';
import { parkLegEnds, routeLegEnds, type LegEnds } from '../lib/stopLinks';
import { suggestWeatherSwaps } from '../lib/weatherSwaps';
import { useForecast } from '../queries/forecast';
import { useParkAlerts } from '../queries/parks';
import type {
  Forecast,
  Park,
  ParkAlert,
  ParkDetails,
  RouteLeg,
  DatedTripDay,
  TripRoute,
} from '../types';
import { IconAlert, IconCar, IconSwap } from './icons';
import LegStopLinks from './LegStopLinks';
import styles from './ItineraryTimeline.module.css';

// A 72 px square crops a 3:2 photo to 108 px wide; 216 px covers it at 2x.
const THUMB_IMAGE_WIDTH = 216;

const hasForecast = (forecast?: Forecast): forecast is Forecast =>
  !!forecast &&
  [
    forecast.high,
    forecast.low,
    forecast.weather,
    forecast.windSpeed,
    forecast.humidity,
    forecast.precipitationChance,
    forecast.icon,
  ].some((value) => value != null);

const degrees = (value: number | null) => (value == null ? 'N/A' : `${value}°`);

const ForecastRow = ({ forecast }: { forecast?: Forecast }) => {
  if (!hasForecast(forecast)) {
    return (
      <p className={styles.noForecast}>
        No forecast yet. Forecasts reach about 7 days ahead.
      </p>
    );
  }
  const feelsLike = feelsLikeF(forecast);
  const rating = rateDay(forecast);
  return (
    <div className={styles.weather}>
      {forecast.icon && (
        <img
          className={styles.weatherIcon}
          src={forecast.icon}
          alt={forecast.weather ?? ''}
        />
      )}
      {(forecast.high != null || forecast.low != null) && (
        <span>{`${degrees(forecast.high)} / ${degrees(forecast.low)}`}</span>
      )}
      {feelsLike != null && <span>{`Feels ${feelsLike}°`}</span>}
      {forecast.precipitationChance != null && (
        <span>{`${forecast.precipitationChance}% rain`}</span>
      )}
      {rating && (
        <span className={styles.rating}>{DAY_RATING_LABELS[rating]}</span>
      )}
    </div>
  );
};

const StopDetails = ({
  park,
  forecast,
}: {
  park: ParkDetails;
  forecast?: Forecast;
}) => (
  <details className={styles.details}>
    <summary>Details</summary>
    {forecast?.humidity != null && <p>Humidity: {forecast.humidity}%</p>}
    {forecast?.windSpeed != null && <p>Wind: {forecast.windSpeed}</p>}
    <p className={styles.links}>
      <a href={park.npsLink}>NPS website</a>
      <a href={park.directions}>Directions</a>
    </p>
  </details>
);

const StopWeather = ({
  park,
  date,
  stored,
  today,
}: {
  park: ParkDetails;
  date: string;
  stored?: Forecast;
  today: string;
}) => {
  const { data: live } = useForecast(park.parkId, date, today);
  const forecast = hasForecast(live) ? live : stored;
  return (
    <>
      <ForecastRow forecast={forecast} />
      <StopDetails
        park={park}
        forecast={forecast}
      />
    </>
  );
};

const AlertTitle = ({ alert }: { alert: ParkAlert }) => {
  if (!alert.url.trim()) {
    return <span className={styles.alertTitle}>{alert.title}</span>;
  }
  return (
    <a
      href={alert.url}
      target='_blank'
      rel='noopener noreferrer'
    >
      {alert.title}
    </a>
  );
};

const ParkAlerts = ({ alerts }: { alerts?: ParkAlert[] }) => {
  if (!alerts?.length) return null;
  return (
    <details className={`${styles.note} ${styles.alert}`}>
      <summary>
        <IconAlert />
        Alerts ({alerts.length})
      </summary>
      <ul className={styles.alertList}>
        {alerts.map((alert) => (
          <li key={alert.id}>
            <AlertTitle alert={alert} />
            <p>{alert.description}</p>
          </li>
        ))}
      </ul>
    </details>
  );
};

const Leg = ({
  label,
  from,
  drive,
  ends,
  destination,
  longDrive,
}: {
  label?: string;
  from?: string;
  drive: RouteLeg;
  ends?: LegEnds;
  destination: string;
  longDrive?: boolean;
}) => (
  <div
    role={from ? 'group' : undefined}
    aria-label={from ? `Drive from ${from}` : undefined}
  >
    <p className={styles.leg}>
      <IconCar />
      {[
        label ?? (from && `From ${from}`),
        keepTogether(formatDriveTime(drive.driveMinutes)),
        keepTogether(`${Math.round(drive.distanceMiles)} mi`),
      ]
        .filter(Boolean)
        .join(' · ')}
    </p>
    <LegStopLinks
      ends={ends}
      destination={destination}
    />
    {longDrive && (
      <p className={`${styles.note} ${styles.tip} ${styles.legNote}`}>
        Long drive: plan a fuel and food stop
      </p>
    )}
  </div>
);

const finalDestination = (route: TripRoute) =>
  route.roundTrip ? 'home' : route.end.label;

interface ItineraryTimelineProps {
  tripDetails: DatedTripDay[];
  route?: TripRoute;
  parks: Map<string, Park>;
  today: string;
  dayIndex: number;
  onOpenPark: (parkId: string) => void;
}

const ItineraryTimeline = ({
  tripDetails,
  route,
  parks,
  today,
  dayIndex,
  onOpenPark,
}: ItineraryTimelineProps) => {
  const parkIds = [
    ...new Set(
      tripDetails.flatMap((day) => day.parkDetails.map((park) => park.parkId)),
    ),
  ];
  const alertsByPark = useParkAlerts(parkIds);
  const swaps = suggestWeatherSwaps(tripDetails);
  const parkNames = new Map(
    tripDetails.flatMap((day) =>
      day.parkDetails.map((park): [string, string] => [
        park.parkId,
        park.parkName,
      ]),
    ),
  );

  const driveDays = route?.days ?? [];
  const finalDay = driveDays.at(-1);
  const finalLeg = route?.finalLeg;
  const legEnds = route && routeLegEnds(route, parks);
  const parkLegs = route?.legs && parkLegEnds(route, parks);
  const stopNames = tripDetails.flatMap((day) =>
    day.parkDetails.map((park) => park.parkName),
  );
  const finalLegIsLong =
    !!route && !!finalLeg && finalLeg.driveMinutes > route.maxDriveHours * 60;
  const lastIndex = tripDetails.length - 1;
  const finalLegOwnDay =
    finalDay && finalDay.date > tripDetails[lastIndex]!.date
      ? finalDay.date
      : undefined;

  const renderDay = (day: DatedTripDay, index: number) => {
    const drive = !route?.legs && arrivalDrive(route, day.date);
    const firstStop = tripDetails
      .slice(0, index)
      .reduce((count, earlier) => count + earlier.parkDetails.length, 0);
    const endsTrip = index === lastIndex && !finalLegOwnDay;
    const dayIsLong = driveDays.find((d) => d.date === day.date)?.longDrive;
    return (
      <section
        key={day.date}
        aria-label={`Day ${index + 1}`}
        className={styles.day}
      >
        {drive && (
          <Leg
            drive={drive}
            ends={legEnds?.arrivals.get(day.date)}
            destination={day.parkDetails.at(-1)?.parkName ?? ''}
            longDrive={dayIsLong && !(endsTrip && finalLegIsLong)}
            from={
              index === 0
                ? route?.start.label
                : tripDetails[index - 1]?.parkDetails.at(-1)?.parkName
            }
          />
        )}
        {day.parkDetails.map((park, parkIndex) => {
          const stop = firstStop + parkIndex;
          const legIntoPark = route?.legs?.[stop];
          const forecast = day.forecastDetails.find(
            (f) => f.parkId === park.parkId,
          );
          const image = parks.get(park.parkId)?.image;
          return (
            <div key={park.parkId}>
              {route && legIntoPark && (
                <Leg
                  drive={legIntoPark}
                  from={stop === 0 ? route.start.label : stopNames[stop - 1]}
                  ends={parkLegs?.[stop]}
                  destination={park.parkName}
                  longDrive={
                    legIntoPark.driveMinutes > route.maxDriveHours * 60
                  }
                />
              )}
              <article
                aria-label={park.parkName}
                className={styles.stop}
              >
                {image ? (
                  <img
                    className={styles.thumb}
                    src={npsImageUrl(image, THUMB_IMAGE_WIDTH)}
                    alt=''
                    loading='lazy'
                    decoding='async'
                  />
                ) : (
                  <span className={styles.thumb} />
                )}
                <div className={styles.body}>
                  <h2 className={styles.name}>{park.parkName}</h2>
                  <p className={styles.meta}>
                    {`Day ${index + 1} · ${formatDay(day.date)}`}
                  </p>
                  <StopWeather
                    park={park}
                    date={day.date}
                    stored={forecast}
                    today={today}
                  />
                  <ParkAlerts alerts={alertsByPark.get(park.parkId)} />
                  <button
                    type='button'
                    className={styles.parkInfo}
                    onClick={() => onOpenPark(park.parkId)}
                  >
                    In the park and camping
                  </button>
                </div>
              </article>
              {swaps
                .filter(
                  (swap) =>
                    swap.fromDate === day.date && swap.parkId === park.parkId,
                )
                .map((swap) => (
                  <p
                    key={swap.toDate}
                    className={`${styles.note} ${styles.tip}`}
                  >
                    <IconSwap />
                    {`Rain likely on ${formatDay(swap.fromDate)}. ${parkNames.get(swap.parkId)} looks drier on ${formatDay(swap.toDate)}.`}
                  </p>
                ))}
            </div>
          );
        })}
        {endsTrip && route && finalLeg && (
          <Leg
            drive={finalLeg}
            from={stopNames.at(-1)}
            ends={legEnds?.final}
            destination={finalDestination(route)}
            longDrive={finalLegIsLong}
            label={finalLegLabel(route)}
          />
        )}
      </section>
    );
  };

  const day = tripDetails[dayIndex];

  return (
    <div className={styles.timeline}>
      {day && renderDay(day, dayIndex)}
      {!day && route && finalLeg && finalLegOwnDay && (
        <section
          aria-label={`Day ${tripDetails.length + 1}`}
          className={styles.day}
        >
          <Leg
            drive={finalLeg}
            ends={legEnds?.final}
            destination={finalDestination(route)}
            longDrive={finalDay?.longDrive}
            label={`${finalLegLabel(route)} on ${formatDay(finalLegOwnDay)}`}
          />
        </section>
      )}
    </div>
  );
};

export default ItineraryTimeline;

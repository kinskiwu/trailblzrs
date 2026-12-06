import { DAY_RATING_LABELS, feelsLikeF, rateDay } from '../lib/dayRating';
import { formatDriveTime } from '../lib/formatDriveTime';
import { dayAnchor, formatDay } from '../lib/tripLabel';
import { suggestWeatherSwaps } from '../lib/weatherSwaps';
import { useParkAlerts } from '../queries/parks';
import type {
  Forecast,
  Park,
  ParkAlert,
  ParkDetails,
  PlannedDay,
  TripDay,
} from '../types';
import { IconAlert, IconCar, IconSwap } from './icons';
import styles from './ItineraryTimeline.module.css';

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
        Forecast available within 7 days of your visit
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
            <a href={alert.url}>{alert.title}</a>
            <p>{alert.description}</p>
          </li>
        ))}
      </ul>
    </details>
  );
};

const Leg = ({ drive, from }: { drive: PlannedDay; from?: string }) => (
  <p className={styles.leg}>
    <IconCar />
    {`${formatDriveTime(drive.driveMinutes)} · ${Math.round(drive.distanceMiles)} mi${from ? ` from ${from}` : ''}`}
  </p>
);

interface ItineraryTimelineProps {
  tripDetails: TripDay[];
  driveDays?: PlannedDay[];
  startLabel?: string;
  parks: Map<string, Park>;
}

const ItineraryTimeline = ({
  tripDetails,
  driveDays = [],
  startLabel,
  parks,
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

  if (!tripDetails.length) {
    return <p className={styles.empty}>No trip details available.</p>;
  }

  return (
    <div className={styles.timeline}>
      {tripDetails.map((day, index) => {
        const drive = driveDays.find((d) => d.date === day.date);
        return (
          <section
            key={day.date}
            id={dayAnchor(day.date)}
            aria-label={`Day ${index + 1}`}
            className={styles.day}
          >
            {drive && (
              <Leg
                drive={drive}
                from={index === 0 ? startLabel : undefined}
              />
            )}
            {day.parkDetails.map((park) => {
              const forecast = day.forecastDetails.find(
                (f) => f.parkId === park.parkId,
              );
              const image = parks.get(park.parkId)?.image;
              return (
                <div key={park.parkId}>
                  <article
                    aria-label={park.parkName}
                    className={styles.stop}
                  >
                    {image ? (
                      <img
                        className={styles.thumb}
                        src={image}
                        alt=''
                        loading='lazy'
                      />
                    ) : (
                      <span className={styles.thumb} />
                    )}
                    <div className={styles.body}>
                      <h3 className={styles.name}>{park.parkName}</h3>
                      <p className={styles.meta}>
                        {`Day ${index + 1} · ${formatDay(day.date)}`}
                      </p>
                      <ForecastRow forecast={forecast} />
                      <StopDetails
                        park={park}
                        forecast={forecast}
                      />
                    </div>
                  </article>
                  <ParkAlerts alerts={alertsByPark.get(park.parkId)} />
                  {swaps
                    .filter(
                      (swap) =>
                        swap.fromDate === day.date &&
                        swap.parkId === park.parkId,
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
          </section>
        );
      })}
    </div>
  );
};

export default ItineraryTimeline;

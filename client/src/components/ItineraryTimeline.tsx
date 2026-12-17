import { DAY_RATING_LABELS, feelsLikeF, rateDay } from '../lib/dayRating';
import { formatDriveTime } from '../lib/formatDriveTime';
import { npsImageUrl } from '../lib/npsImage';
import { dayAnchor, formatDay } from '../lib/tripLabel';
import { routeLegEnds, type LegEnds } from '../lib/stopLinks';
import { suggestWeatherSwaps } from '../lib/weatherSwaps';
import { useForecast } from '../queries/forecast';
import { useParkAlerts } from '../queries/parks';
import type {
  Forecast,
  Park,
  ParkAlert,
  ParkDetails,
  PlannedDay,
  RouteLeg,
  DatedTripDay,
  TripRoute,
} from '../types';
import { IconAlert, IconCar, IconSwap } from './icons';
import InThePark from './InThePark';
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

const keepTogether = (text: string) => text.replaceAll(' ', '\u00a0');

const Leg = ({
  label,
  drive,
  ends,
  destination,
  longDrive,
}: {
  label?: string;
  drive: RouteLeg;
  ends?: LegEnds;
  destination: string;
  longDrive?: boolean;
}) => (
  <>
    <p className={styles.leg}>
      <IconCar />
      {[
        label,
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
  </>
);

const withoutLeg = (day: PlannedDay, leg: RouteLeg): RouteLeg => ({
  driveMinutes: day.driveMinutes - leg.driveMinutes,
  distanceMiles: day.distanceMiles - leg.distanceMiles,
});

const finalDestination = (route: TripRoute) =>
  route.roundTrip ? 'home' : route.end.label;

const finalLegLabel = (route: TripRoute) =>
  route.roundTrip ? 'Drive home' : `Drive to ${route.end.label}`;

interface ItineraryTimelineProps {
  tripDetails: DatedTripDay[];
  route?: TripRoute;
  parks: Map<string, Park>;
  today: string;
}

const ItineraryTimeline = ({
  tripDetails,
  route,
  parks,
  today,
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
    return (
      <p className={styles.empty}>
        No itinerary yet. Plan the route to see each day.
      </p>
    );
  }

  const driveDays = route?.days ?? [];
  const finalDay = driveDays.at(-1);
  const finalLeg = route?.finalLeg;
  const arrivalDrive = (date: string): RouteLeg | undefined => {
    const drive = driveDays.find((d) => d.date === date);
    if (!drive) return undefined;
    return drive === finalDay && finalLeg ? withoutLeg(drive, finalLeg) : drive;
  };
  const legEnds = route && routeLegEnds(route, parks);
  const finalLegIsLong =
    !!route && !!finalLeg && finalLeg.driveMinutes > route.maxDriveHours * 60;
  const lastIndex = tripDetails.length - 1;
  const finalLegOwnDay =
    finalDay && finalDay.date > tripDetails[lastIndex]!.date
      ? finalDay.date
      : undefined;

  return (
    <div className={styles.timeline}>
      {tripDetails.map((day, index) => {
        const drive = arrivalDrive(day.date);
        const endsTrip = index === lastIndex && !finalLegOwnDay;
        const dayIsLong = driveDays.find((d) => d.date === day.date)?.longDrive;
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
                ends={legEnds?.arrivals.get(day.date)}
                destination={day.parkDetails.at(-1)?.parkName ?? ''}
                longDrive={dayIsLong && !(endsTrip && finalLegIsLong)}
                label={
                  route && driveDays[0]?.date === day.date
                    ? `Leave ${route.start.label} on ${formatDay(day.date)}`
                    : undefined
                }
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
                      <InThePark
                        parkId={park.parkId}
                        npsLink={park.npsLink}
                      />
                    </div>
                  </article>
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
            {endsTrip && route && finalLeg && (
              <Leg
                drive={finalLeg}
                ends={legEnds?.final}
                destination={finalDestination(route)}
                longDrive={finalLegIsLong}
                label={finalLegLabel(route)}
              />
            )}
          </section>
        );
      })}
      {route && finalLeg && finalLegOwnDay && (
        <section
          id={dayAnchor(finalLegOwnDay)}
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

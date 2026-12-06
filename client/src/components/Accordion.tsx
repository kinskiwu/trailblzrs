import { useState } from 'react';
import { DAY_RATING_LABELS, feelsLikeF, rateDay } from '../lib/dayRating';
import { formatDriveTime } from '../lib/formatDriveTime';
import { suggestWeatherSwaps } from '../lib/weatherSwaps';
import { useParkAlerts } from '../queries/parks';
import type { Forecast, ParkAlert, PlannedDay, TripDay } from '../types';
import styles from './Accordion.module.css';
import ParkSummary from './ParkSummary';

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
    return <div>Forecast available within 7 days of your visit</div>;
  }
  const feelsLike = feelsLikeF(forecast);
  const rating = rateDay(forecast);
  return (
    <div>
      <div className={styles.weather}>
        {forecast.icon && (
          <img
            src={forecast.icon}
            alt={forecast.weather ?? ''}
          />
        )}
        {(forecast.high != null || forecast.low != null) && (
          <span>{`${degrees(forecast.high)} / ${degrees(forecast.low)}`}</span>
        )}
        {feelsLike != null && <span>{`Feels ${feelsLike}°`}</span>}
        {forecast.precipitationChance != null && (
          <span>Rain: {forecast.precipitationChance}%</span>
        )}
        {rating && (
          <span className={styles.rating}>{DAY_RATING_LABELS[rating]}</span>
        )}
      </div>
      {(forecast.humidity != null || forecast.windSpeed != null) && (
        <details className={styles.details}>
          <summary>Details</summary>
          {forecast.humidity != null && <p>Humidity: {forecast.humidity}%</p>}
          {forecast.windSpeed != null && <p>Wind: {forecast.windSpeed}</p>}
        </details>
      )}
    </div>
  );
};

const ParkAlerts = ({ alerts }: { alerts?: ParkAlert[] }) => {
  if (!alerts?.length) return null;
  return (
    <details className={styles.alerts}>
      <summary>Alerts ({alerts.length})</summary>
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

interface AccordionProps {
  tripDetails: TripDay[];
  driveDays?: PlannedDay[];
}

const DriveSummary = ({ drive }: { drive?: PlannedDay }) =>
  drive && (
    <p className={styles.drive}>
      {`Drive: ${formatDriveTime(drive.driveMinutes)}, ${Math.round(drive.distanceMiles)} mi`}
    </p>
  );

const Accordion = ({ tripDetails, driveDays = [] }: AccordionProps) => {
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
  const [activeDay, setActiveDay] = useState<string | null>(
    tripDetails[0]?.date || null,
  );

  const handleDayClick = (date: string) => {
    setActiveDay(activeDay === date ? null : date);
  };

  if (!tripDetails.length) {
    return <div>No trip details available.</div>;
  }

  return (
    <div className='accordion-container'>
      {tripDetails.map((day, index) => (
        <div
          key={day.date}
          className='accordion-item'
        >
          <div
            className={`accordion-header ${activeDay === day.date ? 'active' : ''}`}
            onClick={() => handleDayClick(day.date)}
          >
            <span className='day-label'>
              Day {index + 1}: {day.date}
            </span>
            <span className='expand-icon'>
              {activeDay === day.date ? '−' : '+'}
            </span>
          </div>
          {activeDay === day.date && (
            <div className='accordion-content'>
              <DriveSummary
                drive={driveDays.find((d) => d.date === day.date)}
              />
              {day.parkDetails.length > 0 && (
                <div className='parks-container'>
                  {day.parkDetails.map((park, idx) => {
                    const forecast = day.forecastDetails.find(
                      (f) => f.parkId === park.parkId,
                    );
                    return (
                      <div key={park.parkId}>
                        <ParkSummary
                          park={park}
                          index={idx}
                        />
                        <ForecastRow forecast={forecast} />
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
                              className={styles.swap}
                            >
                              {`Rain likely on ${swap.fromDate}. ${parkNames.get(swap.parkId)} looks drier on ${swap.toDate}.`}
                            </p>
                          ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default Accordion;

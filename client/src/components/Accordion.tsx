import { useState } from 'react';
import ParkSummary from './ParkSummary';
import type { Forecast, TripDay } from '../types';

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
  ].some((value) => value !== null);

const ForecastExtras = ({ forecast }: { forecast?: Forecast }) => {
  if (!hasForecast(forecast)) {
    return <div>Forecast available within 7 days of your visit</div>;
  }
  return (
    <div>
      {forecast.icon && (
        <img
          src={forecast.icon}
          alt={forecast.weather ?? ''}
        />
      )}
      {forecast.precipitationChance !== null && (
        <span>Rain: {forecast.precipitationChance}%</span>
      )}
    </div>
  );
};

const Accordion = ({ tripDetails }: { tripDetails: TripDay[] }) => {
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
                          forecast={forecast}
                          index={idx}
                        />
                        <ForecastExtras forecast={forecast} />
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

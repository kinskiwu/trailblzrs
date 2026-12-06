import { useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { RoutePlanningUnavailableError } from '../api/PlanApi';
import CarPicker from '../components/CarPicker';
import StartPointPicker from '../components/StartPointPicker';
import TripRouteMap from '../components/TripRouteMap';
import { useTripDraft } from '../contexts/TripDraftContext';
import {
  DEFAULT_PASSENGERS,
  estimateFuel,
  hasGallonPrice,
  isUsableVehicle,
} from '../lib/fuel';
import { usePlanTrip } from '../queries/plan';
import { useDefaultVehicle, useFuelPrices } from '../queries/vehicles';
import type { PlanRequest, Place, VehicleSettings } from '../types';
import styles from './Plan.module.css';

const MAX_TRIP_DAYS = 14;
const MAX_START_DAYS_AHEAD = 7;
const MIN_DRIVE_HOURS = 1;
const MAX_DRIVE_HOURS = 12;
const DEFAULT_DRIVE_HOURS = 6;
const MINUTES_PER_HOUR = 60;
const MANUAL_VEHICLE_ID = 0;

const ROUTING_UNAVAILABLE =
  'Route planning is unavailable right now. You can still pick dates by hand.';

const MANUAL_VEHICLE: VehicleSettings = {
  vehicleId: MANUAL_VEHICLE_ID,
  label: 'Your car',
  mpg: 0,
  fuelType: '',
  passengers: DEFAULT_PASSENGERS,
  pricePerGallon: 0,
};

const isoDate = (daysFromToday: number) => {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  return date.toLocaleDateString('en-CA');
};

const formatDriveTime = (minutes: number) => {
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = Math.round(minutes % MINUTES_PER_HOUR);
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
};

const toNumber = (event: ChangeEvent<HTMLInputElement>) =>
  event.target.valueAsNumber;

const Plan = () => {
  const navigate = useNavigate();
  const {
    parkSelections,
    applyPlan,
    vehicle: draftVehicle,
    setVehicle,
  } = useTripDraft();
  const defaultVehicle = useDefaultVehicle();
  const fuelPrices = useFuelPrices();
  const planTrip = usePlanTrip();

  const [start, setStart] = useState<Place | null>(null);
  const [end, setEnd] = useState<Place | null>(null);
  const [roundTrip, setRoundTrip] = useState(true);
  const [startDate, setStartDate] = useState(isoDate(0));
  const [maxDriveHours, setMaxDriveHours] = useState(DEFAULT_DRIVE_HOURS);
  const [edited, setEdited] = useState<VehicleSettings | null>(draftVehicle);

  const manualVehicle = {
    ...MANUAL_VEHICLE,
    pricePerGallon: fuelPrices.data?.regular ?? 0,
  };
  const vehicle =
    edited ??
    defaultVehicle.data ??
    (defaultVehicle.isError ? manualVehicle : null);
  const isManualVehicle = vehicle?.vehicleId === MANUAL_VEHICLE_ID;
  const editVehicle = (changes: Partial<VehicleSettings>) =>
    vehicle && setEdited({ ...vehicle, ...changes });

  const parkIds = parkSelections.map((selection) => selection.parkId);
  const request: PlanRequest | null =
    start && (roundTrip || end) && parkIds.length > 0
      ? {
          start,
          ...(roundTrip || !end ? {} : { end }),
          roundTrip,
          parkIds,
          startDate,
          maxDriveHours,
        }
      : null;
  const canPlan =
    request !== null &&
    maxDriveHours >= MIN_DRIVE_HOURS &&
    maxDriveHours <= MAX_DRIVE_HOURS &&
    startDate >= isoDate(0) &&
    startDate <= isoDate(MAX_START_DAYS_AHEAD) &&
    !planTrip.isPending;

  const result =
    planTrip.data &&
    JSON.stringify(planTrip.variables) === JSON.stringify(request)
      ? planTrip.data
      : null;
  const totalMiles =
    result?.route.days.reduce((sum, day) => sum + day.distanceMiles, 0) ?? 0;
  const vehicleIsUsable = vehicle !== null && isUsableVehicle(vehicle);
  const fuelIsEstimable =
    vehicle !== null && (isManualVehicle || hasGallonPrice(vehicle.fuelType));
  const fuel =
    result && vehicle && vehicleIsUsable && fuelIsEstimable
      ? estimateFuel({
          miles: totalMiles,
          mpg: vehicle.mpg,
          pricePerGallon: vehicle.pricePerGallon,
          passengers: vehicle.passengers,
        })
      : null;
  const exceedsLimit = result !== null && result.daysNeeded > MAX_TRIP_DAYS;

  const acceptPlan = () => {
    if (!result) return;
    applyPlan(result.parkSelections, result.route);
    setVehicle(isManualVehicle ? null : vehicle);
    navigate('/parks');
  };

  return (
    <div className={styles.page}>
      <h2>Plan road trip</h2>
      <p>
        {parkIds.length === 0 ? (
          <>
            No parks selected. <Link to='/parks'>Pick parks first</Link>.
          </>
        ) : (
          `${parkIds.length} ${parkIds.length === 1 ? 'park' : 'parks'} selected`
        )}
      </p>

      <StartPointPicker
        label='Start'
        value={start}
        onChange={setStart}
        allowLocation
      />

      <fieldset className={styles.tripType}>
        <legend>Trip type</legend>
        <label>
          <input
            type='radio'
            name='trip-type'
            checked={roundTrip}
            onChange={() => setRoundTrip(true)}
          />
          Round trip
        </label>
        <label>
          <input
            type='radio'
            name='trip-type'
            checked={!roundTrip}
            onChange={() => setRoundTrip(false)}
          />
          One-way
        </label>
      </fieldset>
      {!roundTrip && (
        <StartPointPicker
          label='End'
          value={end}
          onChange={setEnd}
        />
      )}

      <label className={styles.field}>
        Start date
        <input
          type='date'
          value={startDate}
          min={isoDate(0)}
          max={isoDate(MAX_START_DAYS_AHEAD)}
          onChange={(event) => setStartDate(event.target.value)}
        />
      </label>
      <label className={styles.field}>
        Daily drive limit (hours)
        <input
          type='number'
          value={maxDriveHours}
          min={MIN_DRIVE_HOURS}
          max={MAX_DRIVE_HOURS}
          onChange={(event) => setMaxDriveHours(toNumber(event))}
        />
      </label>

      {vehicle && !isManualVehicle && (
        <CarPicker
          value={vehicle}
          onChange={setEdited}
        />
      )}
      {isManualVehicle && vehicle && (
        <label className={styles.field}>
          Miles per gallon
          <input
            type='number'
            min={1}
            value={vehicle.mpg || ''}
            onChange={(event) => editVehicle({ mpg: toNumber(event) })}
          />
        </label>
      )}
      {vehicle && (
        <>
          <label className={styles.field}>
            Passengers
            <input
              type='number'
              min={1}
              max={15}
              value={Number.isNaN(vehicle.passengers) ? '' : vehicle.passengers}
              onChange={(event) => editVehicle({ passengers: toNumber(event) })}
            />
          </label>
          <label className={styles.field}>
            Gas price per gallon
            <input
              type='number'
              min={0}
              step={0.01}
              value={
                Number.isNaN(vehicle.pricePerGallon)
                  ? ''
                  : vehicle.pricePerGallon
              }
              onChange={(event) =>
                editVehicle({ pricePerGallon: toNumber(event) })
              }
            />
          </label>
        </>
      )}

      <button
        type='button'
        className={styles.primary}
        disabled={!canPlan}
        onClick={() => request && planTrip.mutate(request)}
      >
        {planTrip.isPending ? 'Planning...' : 'Plan route'}
      </button>

      <div aria-live='polite'>
        {planTrip.isError && (
          <>
            <p role='alert'>
              {planTrip.error instanceof RoutePlanningUnavailableError
                ? ROUTING_UNAVAILABLE
                : 'Could not plan the route. Try again.'}
            </p>
            {planTrip.error instanceof RoutePlanningUnavailableError && (
              <Link to='/parks'>Pick dates by hand</Link>
            )}
          </>
        )}

        {result && (
          <section className={styles.result}>
            <p>Total distance: {Math.round(totalMiles)} mi</p>
            <ol>
              {result.route.days.map((day, index) => (
                <li key={day.date}>
                  {`Day ${index + 1}: ${formatDriveTime(day.driveMinutes)}, ${Math.round(day.distanceMiles)} mi`}
                </li>
              ))}
            </ol>
            <TripRouteMap route={result.route} />
            {fuel && vehicle && (
              <p>
                Fuel: <span>{fuel.gallons.toFixed(1)} gal</span>{' '}
                <span>${fuel.cost.toFixed(2)}</span>{' '}
                <span>
                  ${fuel.costPerPerson.toFixed(2)} each for {vehicle.passengers}
                </span>
              </p>
            )}
            {vehicle && !fuelIsEstimable && (
              <p>No fuel estimate for {vehicle.fuelType} cars.</p>
            )}
            {exceedsLimit && (
              <p role='alert'>
                This trip needs {result.daysNeeded} days; the limit is{' '}
                {MAX_TRIP_DAYS}. Remove a park or raise the daily drive limit.
              </p>
            )}
            <button
              type='button'
              className={styles.primary}
              disabled={exceedsLimit || (!isManualVehicle && !vehicleIsUsable)}
              onClick={acceptPlan}
            >
              Use this plan
            </button>
          </section>
        )}
      </div>
    </div>
  );
};

export default Plan;

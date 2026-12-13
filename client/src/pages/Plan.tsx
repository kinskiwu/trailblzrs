import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { RoutePlanningUnavailableError } from '../api/PlanApi';
import CarPicker from '../components/CarPicker';
import {
  IconBack,
  IconCalendar,
  IconEdit,
  IconFuel,
  IconRoute,
  IconUsers,
} from '../components/icons';
import RadioGroup from '../components/RadioGroup';
import StartPointPicker from '../components/StartPointPicker';
import TripRouteMap from '../components/TripRouteMap';
import { useTripDraft } from '../contexts/TripDraftContext';
import { formatDriveTime } from '../lib/formatDriveTime';
import {
  DEFAULT_PASSENGERS,
  estimateFuel,
  formatGasPrice,
  hasGallonPrice,
  isUsableVehicle,
} from '../lib/fuel';
import { MAX_PLAN_PARKS, toStoredRoute } from '../lib/storedRoute';
import { usePageHeading } from '../lib/usePageHeading';
import { usePlanTrip, useSavedPlace } from '../queries/plan';
import { useDefaultVehicle, useFuelPrices } from '../queries/vehicles';
import type {
  LookedUpVehicle,
  PlanRequest,
  VehicleSettings,
} from '../types';
import styles from './Plan.module.css';

const TRIP_TYPES = [
  { value: 'round', label: 'Round trip' },
  { value: 'one-way', label: 'One-way' },
] as const;

const MAX_TRIP_DAYS = 14;
const TRIP_NAME_MAX_LENGTH = 60;
const MAX_START_DAYS_AHEAD = 7;
const MIN_DRIVE_HOURS = 1;
const MAX_DRIVE_HOURS = 12;
const DEFAULT_DRIVE_HOURS = 6;
const MIN_TRAVELERS = 1;
const MAX_TRAVELERS = 15;
const FIRST_ENTRY_KEY = 'default';

const PARK_LIMIT_MESSAGE = `Plan up to ${MAX_PLAN_PARKS} parks at a time`;

const SAVED_PLACE_UNAVAILABLE =
  "Couldn't load this trip's start or end. Pick it again.";

const ROUTING_UNAVAILABLE =
  'Route planning is unavailable right now. You can still pick dates by hand.';

const GAS_PRICE_PROMPT = 'Enter a gas price to estimate fuel cost';
const GAS_PRICE_UNAVAILABLE = `Gas prices are unavailable. ${GAS_PRICE_PROMPT}`;
const MPG_PROMPT = 'Enter miles per gallon to estimate fuel cost';

type FuelField = 'mpg' | 'pricePerGallon';

const FUEL_FIELD_ERRORS: Record<FuelField, string> = {
  mpg: 'Enter miles per gallon above 0',
  pricePerGallon: 'Enter a gas price above $0',
};

const MANUAL_VEHICLE: VehicleSettings = {
  label: 'Your car',
  mpg: 0,
  passengers: DEFAULT_PASSENGERS,
  pricePerGallon: Number.NaN,
};

const isLookedUp = (vehicle: VehicleSettings): vehicle is LookedUpVehicle =>
  vehicle.vehicleId !== undefined && vehicle.fuelType !== undefined;

const isoDate = (daysFromToday: number) => {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  return date.toLocaleDateString('en-CA');
};

const countOf = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? '' : 's'}`;

const toNumber = (event: ChangeEvent<HTMLInputElement>) =>
  event.target.valueAsNumber;

const isPositive = (value: number) => value > 0;

const firstReason = (reasons: [boolean, string][]) =>
  reasons.find(([applies]) => applies)?.[1] ?? null;

const gasPriceValue = (price: number, focused: boolean) => {
  if (Number.isNaN(price)) return '';
  return focused ? price : formatGasPrice(price);
};

const Plan = () => {
  const navigate = useNavigate();
  const { key: locationKey } = useLocation();
  const {
    parkSelections,
    applyPlan,
    vehicle: draftVehicle,
    setVehicle,
    name,
    setName,
    plannedRoute,
    editingRouteSettings,
    planForm,
    updatePlanForm,
  } = useTripDraft();
  const defaultVehicle = useDefaultVehicle();
  const fuelPrices = useFuelPrices();
  const planTrip = usePlanTrip();
  const headingRef = usePageHeading('Plan your trip');
  const resultsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (planTrip.isSuccess || planTrip.isError) resultsRef.current?.focus();
  }, [planTrip.isSuccess, planTrip.isError]);

  const savedRoute = plannedRoute
    ? toStoredRoute(plannedRoute)
    : editingRouteSettings;
  const knownPlaces = plannedRoute
    ? [plannedRoute.start, plannedRoute.end]
    : [];
  const savedStart = useSavedPlace(savedRoute?.startPlaceId, knownPlaces);
  const savedEnd = useSavedPlace(
    savedRoute && !savedRoute.roundTrip ? savedRoute.endPlaceId : undefined,
    knownPlaces,
  );

  const [gasFocused, setGasFocused] = useState(false);
  const [typedFields, setTypedFields] = useState<FuelField[]>([]);
  const blockerId = useId();
  const mpgErrorId = useId();
  const gasPriceErrorId = useId();
  const start =
    planForm.start === undefined ? (savedStart.data ?? null) : planForm.start;
  const end =
    planForm.end === undefined ? (savedEnd.data ?? null) : planForm.end;
  const roundTrip = planForm.roundTrip ?? savedRoute?.roundTrip ?? true;
  const today = isoDate(0);
  const startDate =
    planForm.startDate && planForm.startDate >= today
      ? planForm.startDate
      : today;
  const maxDriveHours =
    planForm.maxDriveHours ?? savedRoute?.maxDriveHours ?? DEFAULT_DRIVE_HOURS;
  const edited = planForm.vehicle ?? draftVehicle;
  const setEdited = (changed: VehicleSettings) =>
    updatePlanForm({ vehicle: changed });

  const manualVehicle = {
    ...MANUAL_VEHICLE,
    pricePerGallon: fuelPrices.data?.regular ?? Number.NaN,
  };
  const vehicle =
    edited ??
    defaultVehicle.data ??
    (defaultVehicle.isError ? manualVehicle : null);
  const isManualVehicle = vehicle !== null && !isLookedUp(vehicle);
  const lookUpCar = () =>
    vehicle &&
    defaultVehicle.data &&
    setEdited({ ...defaultVehicle.data, passengers: vehicle.passengers });
  const editVehicle = (changes: Partial<VehicleSettings>) =>
    vehicle && setEdited({ ...vehicle, ...changes });
  const typeFuelField =
    (field: FuelField) => (event: ChangeEvent<HTMLInputElement>) => {
      setTypedFields((typed) =>
        typed.includes(field) ? typed : [...typed, field],
      );
      editVehicle({ [field]: toNumber(event) });
    };
  const fuelFieldError = (field: FuelField) =>
    vehicle && typedFields.includes(field) && !isPositive(vehicle[field])
      ? FUEL_FIELD_ERRORS[field]
      : null;
  const mpgError = fuelFieldError('mpg');
  const gasPriceError = fuelFieldError('pricePerGallon');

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
  const overParkLimit = parkIds.length > MAX_PLAN_PARKS;
  const planBlocker = firstReason([
    [parkIds.length === 0, 'Pick at least one park'],
    [overParkLimit, `Pick ${MAX_PLAN_PARKS} parks or fewer`],
    [!start, 'Add a start point'],
    [!roundTrip && !end, 'Add an end point'],
    [
      startDate > isoDate(MAX_START_DAYS_AHEAD),
      `Pick a Leave on date within the next ${MAX_START_DAYS_AHEAD} days`,
    ],
  ]);
  const canPlan = request !== null && !planBlocker && !planTrip.isPending;

  const result =
    planTrip.data &&
    JSON.stringify(planTrip.variables) === JSON.stringify(request)
      ? planTrip.data
      : null;
  const totalMiles =
    result?.route.days.reduce((sum, day) => sum + day.distanceMiles, 0) ?? 0;
  const vehicleIsUsable =
    vehicle !== null &&
    isUsableVehicle(vehicle) &&
    isPositive(vehicle.pricePerGallon);
  const fuelIsEstimable =
    vehicle !== null &&
    (!isLookedUp(vehicle) || hasGallonPrice(vehicle.fuelType));
  const fuelPrompt = firstReason([
    [!isPositive(vehicle?.mpg ?? 0), MPG_PROMPT],
    [
      !isPositive(vehicle?.pricePerGallon ?? 0),
      fuelPrices.isError ? GAS_PRICE_UNAVAILABLE : GAS_PRICE_PROMPT,
    ],
  ]);
  const fuel =
    result && vehicle && vehicleIsUsable && fuelIsEstimable && !fuelPrompt
      ? estimateFuel({
          miles: totalMiles,
          mpg: vehicle.mpg,
          pricePerGallon: vehicle.pricePerGallon,
          passengers: vehicle.passengers,
        })
      : null;
  const exceedsLimit = result !== null && result.daysNeeded > MAX_TRIP_DAYS;

  const driveFillPercent =
    ((maxDriveHours - MIN_DRIVE_HOURS) / (MAX_DRIVE_HOURS - MIN_DRIVE_HOURS)) *
    100;

  const goBack = () =>
    locationKey === FIRST_ENTRY_KEY ? navigate('/') : navigate(-1);

  const acceptPlan = () => {
    if (!result) return;
    applyPlan(result.parkSelections, result.route);
    setVehicle(vehicleIsUsable ? vehicle : null);
    navigate('/parks');
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button
          type='button'
          className={styles.back}
          aria-label='Back'
          onClick={goBack}
        >
          <IconBack />
        </button>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className={styles.title}
        >
          Road trip
        </h1>
      </header>
      <p className={styles.parks}>
        {parkIds.length === 0 ? (
          <>
            No parks selected. <Link to='/parks'>Pick parks first</Link>.
          </>
        ) : (
          `${countOf(parkIds.length, 'park')} selected`
        )}
      </p>
      {overParkLimit && (
        <p
          role='alert'
          className={styles.error}
        >
          {PARK_LIMIT_MESSAGE}
        </p>
      )}

      <div className={styles.layout}>
        <div className={styles.form}>
          <div className={styles.group}>
            <label className={styles.field}>
              <span className={styles.lead}>
                <IconEdit />
              </span>
              <span className={styles.text}>
                <small>Trip name</small>
                <input
                  type='text'
                  value={name}
                  maxLength={TRIP_NAME_MAX_LENGTH}
                  placeholder='Optional'
                  onChange={(event) => setName(event.target.value)}
                />
              </span>
            </label>
          </div>
          <h2 className={styles.label}>Route</h2>
          {(savedStart.isError || savedEnd.isError) && (
            <p
              role='alert'
              className={styles.error}
            >
              {SAVED_PLACE_UNAVAILABLE}
            </p>
          )}
          <div className={styles.group}>
            <StartPointPicker
              key={savedStart.data?.placeId}
              label='Start'
              value={start}
              onChange={(place) => updatePlanForm({ start: place })}
              allowLocation
            />
            {!roundTrip && (
              <StartPointPicker
                key={savedEnd.data?.placeId}
                label='End'
                value={end}
                onChange={(place) => updatePlanForm({ end: place })}
              />
            )}
            <label className={styles.field}>
              <span className={styles.lead}>
                <IconCalendar />
              </span>
              <span className={styles.text}>
                <small>Leave on</small>
                <input
                  type='date'
                  value={startDate}
                  min={today}
                  max={isoDate(MAX_START_DAYS_AHEAD)}
                  onChange={(event) =>
                    updatePlanForm({ startDate: event.target.value })
                  }
                />
              </span>
            </label>
          </div>

          <RadioGroup
            className={styles.segmented}
            label='Trip type'
            options={TRIP_TYPES}
            value={roundTrip ? 'round' : 'one-way'}
            onChange={(type) => updatePlanForm({ roundTrip: type === 'round' })}
          />

          <div className={styles.card}>
            <div className={styles.row}>
              <label htmlFor='max-drive-hours'>Max driving per day</label>
              <output htmlFor='max-drive-hours'>{maxDriveHours} h</output>
            </div>
            <input
              id='max-drive-hours'
              className={styles.slider}
              type='range'
              value={maxDriveHours}
              min={MIN_DRIVE_HOURS}
              max={MAX_DRIVE_HOURS}
              step={1}
              style={{ '--fill': `${driveFillPercent}%` } as CSSProperties}
              onChange={(event) =>
                updatePlanForm({ maxDriveHours: toNumber(event) })
              }
            />
          </div>

          {vehicle && (
            <>
              <h2 className={styles.label}>Your car</h2>
              {isLookedUp(vehicle) ? (
                <CarPicker
                  value={vehicle}
                  onChange={setEdited}
                />
              ) : (
                <div className={styles.card}>
                  {defaultVehicle.data ? (
                    <>
                      <small>Enter your car's miles per gallon.</small>
                      <button
                        type='button'
                        className={styles.lookUp}
                        onClick={lookUpCar}
                      >
                        Look up your car
                      </button>
                    </>
                  ) : (
                    <small>
                      The car lookup is down. Enter your miles per gallon.
                    </small>
                  )}
                </div>
              )}
              <div className={styles.specs}>
                <div className={styles.spec}>
                  <small>Combined</small>
                  {isManualVehicle ? (
                    <input
                      type='number'
                      aria-label='Combined miles per gallon'
                      min={1}
                      value={vehicle.mpg || ''}
                      aria-invalid={mpgError ? true : undefined}
                      aria-describedby={mpgError ? mpgErrorId : undefined}
                      onChange={typeFuelField('mpg')}
                    />
                  ) : (
                    <b>{vehicle.mpg} mpg</b>
                  )}
                </div>
                <div className={styles.spec}>
                  <small>Fuel</small>
                  <b>{vehicle.fuelType || 'Regular'}</b>
                </div>
                <div className={styles.spec}>
                  <small>Gas price</small>
                  <span className={styles.price}>
                    $
                    <input
                      type='number'
                      aria-label='Gas price per gallon'
                      min={0}
                      step={0.01}
                      value={gasPriceValue(vehicle.pricePerGallon, gasFocused)}
                      aria-invalid={gasPriceError ? true : undefined}
                      aria-describedby={
                        gasPriceError ? gasPriceErrorId : undefined
                      }
                      onFocus={() => setGasFocused(true)}
                      onBlur={() => setGasFocused(false)}
                      onChange={typeFuelField('pricePerGallon')}
                    />
                  </span>
                </div>
              </div>
              {mpgError && (
                <p
                  id={mpgErrorId}
                  role='alert'
                  className={styles.error}
                >
                  {mpgError}
                </p>
              )}
              {gasPriceError && (
                <p
                  id={gasPriceErrorId}
                  role='alert'
                  className={styles.error}
                >
                  {gasPriceError}
                </p>
              )}

              <div className={styles.field}>
                <span className={styles.lead}>
                  <IconUsers />
                </span>
                <div className={styles.text}>
                  <small>Travelers</small>
                  <output aria-label='Travelers'>{vehicle.passengers}</output>
                </div>
                <div className={styles.stepper}>
                  <button
                    type='button'
                    aria-label='Fewer travelers'
                    disabled={vehicle.passengers <= MIN_TRAVELERS}
                    onClick={() =>
                      editVehicle({ passengers: vehicle.passengers - 1 })
                    }
                  >
                    &minus;
                  </button>
                  <button
                    type='button'
                    aria-label='More travelers'
                    disabled={vehicle.passengers >= MAX_TRAVELERS}
                    onClick={() =>
                      editVehicle({ passengers: vehicle.passengers + 1 })
                    }
                  >
                    +
                  </button>
                </div>
              </div>
            </>
          )}

          <div className={styles.dock}>
            {planBlocker && (
              <p
                id={blockerId}
                className={`${styles.error} ${styles.blocker}`}
              >
                {planBlocker}
              </p>
            )}
            <button
              type='button'
              className={styles.cta}
              disabled={!canPlan}
              aria-describedby={planBlocker ? blockerId : undefined}
              onClick={() => request && planTrip.mutate(request)}
            >
              <IconRoute />
              {planTrip.isPending ? 'Planning...' : 'Plan my route'}
            </button>
          </div>
        </div>

        <section
          ref={resultsRef}
          tabIndex={-1}
          className={styles.results}
          aria-label='Route plan'
          aria-live='polite'
        >
          {planTrip.isError && (
            <>
              <p
                role='alert'
                className={styles.error}
              >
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
              <p className={styles.total}>
                Total distance: {Math.round(totalMiles)} mi
              </p>
              <ol className={styles.days}>
                {result.route.days.map((day, index) => (
                  <li key={day.date}>
                    {`Day ${index + 1}: ${formatDriveTime(day.driveMinutes)}, ${Math.round(day.distanceMiles)} mi`}
                  </li>
                ))}
              </ol>
              <TripRouteMap
                storedRoute={toStoredRoute(result.route)}
                route={result.route}
              />
              {fuelIsEstimable && (fuel || fuelPrompt) && (
                <section
                  className={styles.estimate}
                  aria-label='Fuel estimate'
                >
                  <div className={styles.estimateHead}>
                    <small>
                      Estimated fuel &middot; {Math.round(totalMiles)} mi{' '}
                      {result.route.roundTrip ? 'round trip' : 'one way'}
                    </small>
                    <IconFuel />
                  </div>
                  {fuel ? (
                    <>
                      <p
                        className={styles.cost}
                      >{`$${fuel.cost.toFixed(2)}`}</p>
                      <div className={styles.figures}>
                        <div>
                          <b>{`${fuel.gallons.toFixed(1)} gal`}</b>
                          <small>fuel</small>
                        </div>
                        <div>
                          <b>{`$${fuel.costPerPerson.toFixed(2)}`}</b>
                          <small>per person</small>
                        </div>
                        <div>
                          <b>{countOf(result.daysNeeded, 'day')}</b>
                          <small>{countOf(parkIds.length, 'park')}</small>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p>{fuelPrompt}</p>
                  )}
                </section>
              )}
              {vehicle && !fuelIsEstimable && (
                <p>No fuel estimate for {vehicle.fuelType} cars.</p>
              )}
              {exceedsLimit && (
                <p
                  role='alert'
                  className={styles.error}
                >
                  This trip needs {result.daysNeeded} days; the limit is{' '}
                  {MAX_TRIP_DAYS}. Remove a park or raise the daily drive limit.
                </p>
              )}
              <button
                type='button'
                className={styles.accept}
                disabled={
                  exceedsLimit || (!isManualVehicle && !vehicleIsUsable)
                }
                onClick={acceptPlan}
              >
                Use this plan
              </button>
            </section>
          )}
        </section>
      </div>
    </div>
  );
};

export default Plan;

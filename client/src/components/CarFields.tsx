import { useId, useState, type ChangeEvent } from 'react';
import {
  DEFAULT_PASSENGERS,
  MAX_FEES_AND_TOLLS,
  MAX_MPG,
  MIN_MPG,
  estimateFuel,
  formatGasPrice,
  isUsableVehicle,
  isValidFees,
  isValidMpg,
  tripCostOf,
} from '../lib/fuel';
import { useDefaultVehicle, useFuelPrices } from '../queries/vehicles';
import type { LookedUpVehicle, VehicleSettings } from '../types';
import CarPicker from './CarPicker';
import { IconFuel, IconUsers } from './icons';
import styles from './CarFields.module.css';

const MIN_TRAVELERS = 1;
const MAX_TRAVELERS = 15;
const FEES_ERROR = `Enter an amount from $0 to $${MAX_FEES_AND_TOLLS.toLocaleString('en-US')}`;

type FuelField = 'mpg' | 'pricePerGallon';

const FUEL_FIELD_ERRORS: Record<FuelField, string> = {
  mpg: `Enter fuel economy from ${MIN_MPG} to ${MAX_MPG} mpg`,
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

const isPositive = (value: number) => value > 0;

const isValidFuelField: Record<FuelField, (value: number) => boolean> = {
  mpg: isValidMpg,
  pricePerGallon: isPositive,
};

const toNumber = (event: ChangeEvent<HTMLInputElement>) =>
  event.target.valueAsNumber;

const gasPriceValue = (price: number, focused: boolean) => {
  if (Number.isNaN(price)) return '';
  return focused ? price : formatGasPrice(price);
};

const summaryOf = (vehicle: VehicleSettings | null) => {
  if (!vehicle) return 'Loading your car';
  if (!isPositive(vehicle.mpg)) return 'Add your car and gas price';
  const gas = isPositive(vehicle.pricePerGallon)
    ? `$${formatGasPrice(vehicle.pricePerGallon)}/gal`
    : 'gas price needed';
  return `${vehicle.label} · ${vehicle.mpg} mpg · ${gas}`;
};

type FuelEstimate = { cost: number } | { hint: string } | null;

const fuelEstimateOf = (
  vehicle: VehicleSettings | null,
  miles: number,
  pricesDown: boolean,
): FuelEstimate => {
  if (!vehicle) return null;
  if (miles <= 0)
    return { hint: 'The fuel cost appears once your route is planned.' };
  if (!isPositive(vehicle.pricePerGallon))
    return {
      hint:
        pricesDown && Number.isNaN(vehicle.pricePerGallon)
          ? 'Gas prices are unavailable right now. Type a price per gallon to see the fuel cost.'
          : 'Enter a gas price above $0 to see the fuel cost.',
    };
  if (!isUsableVehicle(vehicle))
    return {
      hint: 'Enter your fuel economy and gas price to see the fuel cost.',
    };
  return { cost: estimateFuel({ miles, ...vehicle }).cost };
};

const costLineOf = (
  fuel: FuelEstimate,
  feesAndTolls: number,
  miles: number,
) => {
  if (feesAndTolls > 0)
    return `Trip cost ≈ $${tripCostOf(fuel && 'cost' in fuel ? fuel.cost : undefined, feesAndTolls)}`;
  if (!fuel) return null;
  return 'hint' in fuel
    ? fuel.hint
    : `Fuel cost ≈ $${Math.round(fuel.cost)} for ${Math.round(miles)} mi`;
};

interface CarFieldsProps {
  vehicle: VehicleSettings | null;
  miles: number;
  feesAndTolls?: number;
  onChange: (vehicle: VehicleSettings) => void;
  onFeesChange: (feesAndTolls: number | undefined) => void;
}

const CarFields = ({
  vehicle: saved,
  miles,
  feesAndTolls,
  onChange,
  onFeesChange,
}: CarFieldsProps) => {
  const defaultVehicle = useDefaultVehicle();
  const fuelPrices = useFuelPrices();
  const [open, setOpen] = useState(false);
  const [gasFocused, setGasFocused] = useState(false);
  const [leftMpgInvalid, setLeftMpgInvalid] = useState(false);
  const [typedFields, setTypedFields] = useState<FuelField[]>([]);
  const [feesDraft, setFeesDraft] = useState<string | null>(null);
  const feesId = useId();
  const feesErrorId = useId();
  const panelId = useId();
  const mpgErrorId = useId();
  const gasPriceErrorId = useId();

  const manualVehicle = {
    ...MANUAL_VEHICLE,
    pricePerGallon: fuelPrices.data?.regular ?? Number.NaN,
  };
  const vehicle = saved ?? (defaultVehicle.isError ? manualVehicle : null);
  const isManualVehicle = vehicle !== null && !isLookedUp(vehicle);

  const lookUpCar = () =>
    vehicle &&
    defaultVehicle.data &&
    onChange({ ...defaultVehicle.data, passengers: vehicle.passengers });
  const editVehicle = (changes: Partial<VehicleSettings>) =>
    vehicle && onChange({ ...vehicle, ...changes });
  const typeFuelField =
    (field: FuelField) => (event: ChangeEvent<HTMLInputElement>) => {
      setTypedFields((typed) =>
        typed.includes(field) ? typed : [...typed, field],
      );
      editVehicle({ [field]: toNumber(event) });
    };
  const fuelFieldError = (field: FuelField) =>
    vehicle &&
    typedFields.includes(field) &&
    !isValidFuelField[field](vehicle[field])
      ? FUEL_FIELD_ERRORS[field]
      : null;
  const typeFees = (event: ChangeEvent<HTMLInputElement>) => {
    setFeesDraft(event.target.value);
    if (event.target.validity.badInput) return;
    if (event.target.value === '') return onFeesChange(undefined);
    if (isValidFees(event.target.valueAsNumber))
      onFeesChange(event.target.valueAsNumber);
  };
  const feesInvalid =
    feesDraft !== null && feesDraft !== '' && !isValidFees(Number(feesDraft));
  const costLine = costLineOf(
    fuelEstimateOf(vehicle, miles, fuelPrices.isError),
    feesAndTolls ?? 0,
    miles,
  );
  const mpgProblem = fuelFieldError('mpg');
  // A valid mpg can start with an invalid digit, so the error waits until the user leaves the field.
  const mpgError = leftMpgInvalid ? mpgProblem : null;
  const gasPriceError = fuelFieldError('pricePerGallon');

  return (
    <section aria-label='Car and gas'>
      <button
        type='button'
        className={styles.summary}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        <span className={styles.lead}>
          <IconFuel />
        </span>
        <span className={styles.line}>
          {summaryOf(vehicle)}
          {costLine && <small className={styles.cost}>{costLine}</small>}
        </span>
        <span className={styles.change}>{open ? 'Close' : 'Change'}</span>
      </button>
      <div
        id={panelId}
        className={styles.panel}
        hidden={!open}
      >
        {vehicle && (
          <>
            <p className={styles.note}>
              Fuel economy and gas price estimate this trip&apos;s fuel cost.
            </p>
            {isLookedUp(vehicle) ? (
              <CarPicker
                value={vehicle}
                onChange={onChange}
              />
            ) : (
              <div
                className={`${styles.card} ${mpgError ? styles.invalid : ''}`}
              >
                <div className={styles.help}>
                  <small>
                    {defaultVehicle.isError
                      ? "The car lookup is down. Enter your car's fuel economy in miles per gallon (mpg)."
                      : "Enter your car's fuel economy in miles per gallon (mpg)."}
                  </small>
                  {mpgError && (
                    <p
                      id={mpgErrorId}
                      role='alert'
                    >
                      {mpgError}
                    </p>
                  )}
                </div>
                {defaultVehicle.data && (
                  <button
                    type='button'
                    className={styles.lookUp}
                    onClick={lookUpCar}
                  >
                    Look up your car
                  </button>
                )}
              </div>
            )}
            <div className={styles.specs}>
              <div className={styles.spec}>
                <small>Fuel economy (mpg)</small>
                {isManualVehicle ? (
                  <input
                    type='number'
                    aria-label='Fuel economy (mpg)'
                    min={MIN_MPG}
                    max={MAX_MPG}
                    value={vehicle.mpg || ''}
                    aria-invalid={mpgError ? true : undefined}
                    aria-describedby={mpgError ? mpgErrorId : undefined}
                    onBlur={() => setLeftMpgInvalid(mpgProblem !== null)}
                    onChange={typeFuelField('mpg')}
                  />
                ) : (
                  <b>{vehicle.mpg} mpg</b>
                )}
              </div>
              <div className={styles.spec}>
                <small>Fuel type</small>
                <b>{vehicle.fuelType || 'Regular'}</b>
              </div>
              <div className={styles.spec}>
                <small>Gas price (per gallon)</small>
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
          </>
        )}
        <div className={styles.fees}>
          <label htmlFor={feesId}>Entrance fees and tolls (optional)</label>
          <span className={styles.price}>
            $
            <input
              id={feesId}
              type='number'
              inputMode='decimal'
              min={0}
              step={0.01}
              value={feesDraft ?? feesAndTolls ?? 0}
              aria-invalid={feesInvalid ? true : undefined}
              aria-describedby={feesInvalid ? feesErrorId : undefined}
              onFocus={(event) => event.target.select()}
              onBlur={() => !feesInvalid && setFeesDraft(null)}
              onChange={typeFees}
            />
          </span>
        </div>
        {costLine && <p className={styles.estimate}>{costLine}</p>}
        {feesInvalid && (
          <p
            id={feesErrorId}
            role='alert'
            className={styles.error}
          >
            {FEES_ERROR}
          </p>
        )}
        {vehicle && (
          <>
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
      </div>
    </section>
  );
};

export default CarFields;

import { useId, useState, type ChangeEvent } from 'react';
import { formatGasPrice, DEFAULT_PASSENGERS } from '../lib/fuel';
import { useDefaultVehicle, useFuelPrices } from '../queries/vehicles';
import type { LookedUpVehicle, VehicleSettings } from '../types';
import CarPicker from './CarPicker';
import { IconFuel, IconUsers } from './icons';
import styles from './CarFields.module.css';

const MIN_TRAVELERS = 1;
const MAX_TRAVELERS = 15;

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

const isPositive = (value: number) => value > 0;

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

interface CarFieldsProps {
  vehicle: VehicleSettings | null;
  onChange: (vehicle: VehicleSettings) => void;
}

const CarFields = ({ vehicle: saved, onChange }: CarFieldsProps) => {
  const defaultVehicle = useDefaultVehicle();
  const fuelPrices = useFuelPrices();
  const [open, setOpen] = useState(false);
  const [gasFocused, setGasFocused] = useState(false);
  const [typedFields, setTypedFields] = useState<FuelField[]>([]);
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
    vehicle && typedFields.includes(field) && !isPositive(vehicle[field])
      ? FUEL_FIELD_ERRORS[field]
      : null;
  const mpgError = fuelFieldError('mpg');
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
        <span className={styles.line}>{summaryOf(vehicle)}</span>
        <span className={styles.change}>{open ? 'Close' : 'Change'}</span>
      </button>
      <div
        id={panelId}
        className={styles.panel}
        hidden={!open}
      >
        {vehicle && (
          <>
            {isLookedUp(vehicle) ? (
              <CarPicker
                value={vehicle}
                onChange={onChange}
              />
            ) : (
              <div className={styles.card}>
                <small>
                  {defaultVehicle.isError
                    ? 'The car lookup is down. Enter your miles per gallon.'
                    : "Enter your car's miles per gallon."}
                </small>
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
                <small>City and highway</small>
                {isManualVehicle ? (
                  <input
                    type='number'
                    aria-label='City and highway miles per gallon'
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
      </div>
    </section>
  );
};

export default CarFields;

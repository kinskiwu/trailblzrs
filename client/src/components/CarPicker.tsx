import { useId, useRef, useState } from 'react';
import { useDismissOnOutsidePress } from '../hooks/useDismissOnOutsidePress';
import {
  useSelectVehicle,
  useVehicleSpec,
  useVehicleMakes,
  useVehicleModels,
  useVehicleOptions,
  useVehicleYears,
} from '../queries/vehicles';
import type { LookedUpVehicle, MenuItem, VehicleSettings } from '../types';
import CarImage from './CarImage';
import styles from './CarPicker.module.css';

interface CarPickerProps {
  value: LookedUpVehicle;
  onChange: (vehicle: VehicleSettings) => void;
}

interface MenuSelectProps {
  label: string;
  value: string;
  items: MenuItem[] | undefined;
  onChange: (value: string) => void;
}

const MenuSelect = ({ label, value, items, onChange }: MenuSelectProps) => {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        disabled={!items}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value=''>Select</option>
        {items?.map((item) => (
          <option
            key={item.value}
            value={item.value}
          >
            {item.text}
          </option>
        ))}
      </select>
    </div>
  );
};

const CarPicker = ({ value, onChange }: CarPickerProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const [year, setYear] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const years = useVehicleYears(isOpen);
  const makes = useVehicleMakes(year);
  const models = useVehicleModels(year, make);
  const trims = useVehicleOptions(year, make, model);
  const selectVehicle = useSelectVehicle();
  const spec = useVehicleSpec(value.vehicleId).data;

  useDismissOnOutsidePress(cardRef, isOpen, () => setIsOpen(false));

  const chooseYear = (next: string) => {
    setYear(next);
    setMake('');
    setModel('');
  };

  const chooseMake = (next: string) => {
    setMake(next);
    setModel('');
  };

  const chooseTrim = (vehicleId: string) => {
    if (!vehicleId) return;
    selectVehicle.mutate(
      { vehicleId: Number(vehicleId), passengers: value.passengers },
      {
        onSuccess: (vehicle) => {
          onChange({ ...vehicle, feesAndTolls: value.feesAndTolls });
          setIsOpen(false);
        },
      },
    );
  };

  return (
    <div
      ref={cardRef}
      className={styles.card}
    >
      <div className={styles.picture}>
        {spec && <CarImage bodyType={spec.bodyType} />}
      </div>
      <div className={styles.name}>
        <strong>{value.label}</strong>
        {spec && <small>{spec.vehicleClass}</small>}
      </div>
      <button
        type='button'
        className={styles.change}
        onClick={() => setIsOpen((open) => !open)}
      >
        {isOpen ? 'Close' : 'Change'}
      </button>

      {isOpen && (
        <div
          className={styles.sheet}
          role='group'
          aria-label='Choose your car'
        >
          <MenuSelect
            label='Year'
            value={year}
            items={years.data}
            onChange={chooseYear}
          />
          <MenuSelect
            label='Make'
            value={make}
            items={makes.data}
            onChange={chooseMake}
          />
          <MenuSelect
            label='Model'
            value={model}
            items={models.data}
            onChange={setModel}
          />
          <MenuSelect
            label='Trim'
            value=''
            items={trims.data}
            onChange={chooseTrim}
          />
          {(years.isError ||
            makes.isError ||
            models.isError ||
            trims.isError ||
            selectVehicle.isError) && (
            <p role='alert'>
              Couldn&apos;t load car data. Try again in a minute.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default CarPicker;

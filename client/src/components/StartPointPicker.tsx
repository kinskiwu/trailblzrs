import { useId, useState, type ChangeEvent } from 'react';
import { usePlaceSearch, useReversePlace } from '../queries/plan';
import type { Place } from '../types';
import { IconPin } from './icons';
import styles from './StartPointPicker.module.css';

const LOCATION_OFF =
  'Location is off for this site. Search for your start point instead.';

interface StartPointPickerProps {
  label: string;
  value: Place | null;
  onChange: (place: Place | null) => void;
  allowLocation?: boolean;
}

const StartPointPicker = ({
  label,
  value,
  onChange,
  allowLocation = false,
}: StartPointPickerProps) => {
  const inputId = useId();
  const [text, setText] = useState(value?.label ?? '');
  const [notice, setNotice] = useState<string | null>(null);
  const search = usePlaceSearch(text, value === null);
  const reverse = useReversePlace();

  const choose = (place: Place) => {
    setText(place.label);
    onChange(place);
  };

  const handleTextChange = (event: ChangeEvent<HTMLInputElement>) => {
    setText(event.target.value);
    setNotice(null);
    if (value) onChange(null);
  };

  const requestLocation = () => {
    setNotice(null);
    if (!navigator.geolocation) {
      setNotice(LOCATION_OFF);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        reverse.mutate(
          { lat: coords.latitude, lon: coords.longitude },
          { onSuccess: choose, onError: () => setNotice(LOCATION_OFF) },
        ),
      () => setNotice(LOCATION_OFF),
    );
  };

  const places = value ? [] : (search.data ?? []);

  return (
    <div className={styles.picker}>
      <div className={styles.field}>
        <span className={styles.lead}>
          <IconPin />
        </span>
        <div className={styles.text}>
          <label htmlFor={inputId}>{label}</label>
          <input
            id={inputId}
            type='search'
            autoComplete='off'
            value={text}
            onChange={handleTextChange}
            placeholder='Search for a place'
          />
        </div>
        {allowLocation && (
          <button
            type='button'
            className={styles.location}
            aria-label='Use my current location'
            onClick={requestLocation}
            disabled={reverse.isPending}
          >
            Current
          </button>
        )}
      </div>
      {notice && (
        <p
          role='status'
          className={styles.notice}
        >
          {notice}
        </p>
      )}
      {places.length > 0 && (
        <>
          <ul className={styles.results}>
            {places.map((place) => (
              <li key={`${place.label},${place.lat},${place.lon}`}>
                <button
                  type='button'
                  onClick={() => choose(place)}
                >
                  {place.label}
                </button>
              </li>
            ))}
          </ul>
          <p className={styles.attribution}>
            Search by <a href='https://www.geoapify.com/'>Geoapify</a>, ©{' '}
            <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a>{' '}
            contributors
          </p>
        </>
      )}
    </div>
  );
};

export default StartPointPicker;

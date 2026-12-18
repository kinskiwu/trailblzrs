import { useId, useRef, useState, type ChangeEvent } from 'react';
import { useDismissOnOutsidePress } from '../hooks/useDismissOnOutsidePress';
import { newSessionToken } from '../lib/sessionToken';
import {
  usePlaceSearch,
  useResolvePlace,
  useReversePlace,
} from '../queries/plan';
import type { Place, PlaceSuggestion } from '../types';
import { IconPin } from './icons';
import styles from './StartPointPicker.module.css';

const PLACE_UNAVAILABLE = "Couldn't load that place. Try another.";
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
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(value?.label ?? '');
  const [notice, setNotice] = useState<string | null>(null);
  const [resultsHidden, setResultsHidden] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const [sessionToken, setSessionToken] = useState(newSessionToken);
  const search = usePlaceSearch(text, value === null, sessionToken);
  const resolve = useResolvePlace();
  const reverse = useReversePlace();

  const choose = (place: Place) => {
    setText(place.label);
    onChange(place);
  };

  const chooseSuggestion = ({ placeId }: PlaceSuggestion) =>
    resolve.mutate(
      { placeId, sessionToken },
      {
        onSuccess: (place) => {
          setSessionToken(newSessionToken());
          choose(place);
          inputRef.current?.focus();
        },
        onError: () => setNotice(PLACE_UNAVAILABLE),
      },
    );

  const handleTextChange = (event: ChangeEvent<HTMLInputElement>) => {
    setText(event.target.value);
    setNotice(null);
    setResultsHidden(false);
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

  const suggestions = value || resultsHidden ? [] : (search.data ?? []);
  useDismissOnOutsidePress(pickerRef, suggestions.length > 0, () =>
    setResultsHidden(true),
  );

  return (
    <div
      ref={pickerRef}
      className={styles.picker}
    >
      <div className={styles.field}>
        <span className={styles.lead}>
          <IconPin />
        </span>
        <div className={styles.text}>
          <label htmlFor={inputId}>{label}</label>
          <input
            ref={inputRef}
            id={inputId}
            type='search'
            autoComplete='off'
            autoCorrect='off'
            autoCapitalize='words'
            spellCheck={false}
            value={text}
            onChange={handleTextChange}
            onFocus={() => setResultsHidden(false)}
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
      {suggestions.length > 0 && (
        <>
          <ul className={styles.results}>
            {suggestions.map((suggestion) => (
              <li key={suggestion.placeId}>
                <button
                  type='button'
                  disabled={resolve.isPending}
                  onClick={() => chooseSuggestion(suggestion)}
                >
                  {suggestion.label}
                </button>
              </li>
            ))}
          </ul>
          <p className={styles.attribution}>Powered by Google</p>
        </>
      )}
    </div>
  );
};

export default StartPointPicker;

import { useId, useRef, useState, type ChangeEvent } from 'react';
import { useDismissOnOutsidePress } from '../hooks/useDismissOnOutsidePress';
import {
  LOCATE_TIMEOUT_MS,
  PERMISSION_DENIED,
} from '../contexts/NearMeContext';
import { newSessionToken } from '../lib/sessionToken';
import {
  usePlaceSearch,
  useResolvePlace,
  useRecentStarts,
  useReversePlace,
} from '../queries/plan';
import type { Place, PlaceSuggestion } from '../types';
import { IconPin } from './icons';
import styles from './StartPointPicker.module.css';

const PLACE_UNAVAILABLE = "Couldn't load that place. Try another.";
const TIMEOUT = 3;
const TYPE_AN_ADDRESS = 'Type an address instead.';
const LOCATION_UNSUPPORTED = `This browser can't share your location. ${TYPE_AN_ADDRESS}`;
const LOCATION_UNAVAILABLE = `We couldn't find where you are. ${TYPE_AN_ADDRESS}`;
const LOCATION_TIMED_OUT =
  'Finding your location took too long. Try again, or type an address.';
const LOCATION_ADDRESS_MISSING = `We couldn't find an address for your location. ${TYPE_AN_ADDRESS}`;
const LOCATION_BLOCKED =
  'Location is blocked for this site. Type an address, or allow it:';
const LOCATION_FAILURES: Record<number, string> = {
  [PERMISSION_DENIED]: LOCATION_BLOCKED,
  [TIMEOUT]: LOCATION_TIMED_OUT,
};
const ALLOW_LOCATION_STEPS = [
  'Chrome: click the icon left of the address, open Site settings, set Location to Allow.',
  'Safari on Mac: Page menu, Website Settings, set Location to Allow.',
  'iPhone: Page menu in Safari, Website Settings, set Location to Allow, or Settings, Apps, Safari, Location.',
];

interface StartPointPickerProps {
  label: string;
  value: Place | null;
  onChange: (place: Place | null) => void;
  allowLocation?: boolean;
  geolocation?: Pick<Geolocation, 'getCurrentPosition'>;
}

const StartPointPicker = ({
  label,
  value,
  onChange,
  allowLocation = false,
  geolocation,
}: StartPointPickerProps) => {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(value?.label ?? '');
  const [notice, setNotice] = useState<string | null>(null);
  const [locationBlocked, setLocationBlocked] = useState(false);
  const [resultsHidden, setResultsHidden] = useState(false);
  const [focused, setFocused] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const [sessionToken, setSessionToken] = useState(newSessionToken);
  const search = usePlaceSearch(text, value === null, sessionToken);
  const resolve = useResolvePlace();
  const reverse = useReversePlace();
  const recentStarts = useRecentStarts(allowLocation && focused);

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
    setLocationBlocked(false);
    setResultsHidden(false);
    if (value) onChange(null);
  };

  const failLocation = ({ code }: Pick<GeolocationPositionError, 'code'>) => {
    setLocationBlocked(code === PERMISSION_DENIED);
    setNotice(LOCATION_FAILURES[code] ?? LOCATION_UNAVAILABLE);
  };

  const requestLocation = () => {
    setNotice(null);
    setLocationBlocked(false);
    const locator = geolocation ?? navigator.geolocation;
    if (!locator) {
      setNotice(LOCATION_UNSUPPORTED);
      return;
    }
    locator.getCurrentPosition(
      ({ coords }) =>
        reverse.mutate(
          { lat: coords.latitude, lon: coords.longitude },
          {
            onSuccess: choose,
            onError: () => setNotice(LOCATION_ADDRESS_MISSING),
          },
        ),
      failLocation,
      { timeout: LOCATE_TIMEOUT_MS },
    );
  };

  const suggestions = value || resultsHidden ? [] : (search.data ?? []);
  const recents =
    focused && !value && !text.trim() ? (recentStarts.data ?? []) : [];
  useDismissOnOutsidePress(
    pickerRef,
    suggestions.length > 0 || recents.length > 0,
    () => {
      setResultsHidden(true);
      setFocused(false);
    },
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
            onFocus={() => {
              setResultsHidden(false);
              setFocused(true);
            }}
            placeholder='Search for a place'
          />
        </div>
      </div>
      {allowLocation && (
        <button
          type='button'
          className={styles.location}
          onClick={requestLocation}
          disabled={reverse.isPending}
        >
          <IconPin />
          Use my current location
        </button>
      )}
      {notice && (
        <div
          role='status'
          className={styles.notice}
        >
          <p>{notice}</p>
          {locationBlocked && (
            <ul>
              {ALLOW_LOCATION_STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {recents.length > 0 && (
        <ul className={styles.results}>
          {recents.map((place) => (
            <li key={place.placeId}>
              <button
                type='button'
                onClick={() => choose(place)}
              >
                {place.label}
              </button>
            </li>
          ))}
        </ul>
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

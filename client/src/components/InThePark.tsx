import { useIsOnline } from '../lib/useIsOnline';
import { formatVisitDate } from '../lib/visitDate';
import { useParkFacilities } from '../queries/parks';
import type { FacilityPlace, ParkFacilities } from '../types';
import styles from './InThePark.module.css';

const TRUSTED_HOSTS = ['www.nps.gov', 'www.recreation.gov'];

const isTrustedUrl = (url: string) => {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && TRUSTED_HOSTS.includes(hostname);
  } catch {
    return false;
  }
};

const Linked = ({ url, children }: { url?: string; children: string }) =>
  url && isTrustedUrl(url) ? (
    <a
      href={url}
      target='_blank'
      rel='noopener noreferrer'
    >
      {children}
    </a>
  ) : (
    children
  );

const Place = ({ place }: { place: FacilityPlace }) => (
  <Linked url={place.url}>{place.name}</Linked>
);

const fuelNote = ({ fuelInside, nearestTown }: ParkFacilities) => {
  if (fuelInside === 'yes') return 'Fuel inside the park';
  if (fuelInside === 'no' && nearestTown) {
    return `No fuel inside the park. Fill up in ${nearestTown}.`;
  }
};

const checkedOn = (checkedAt: string) =>
  formatVisitDate(new Date(checkedAt).toLocaleDateString('en-CA'));

const InThePark = ({
  parkId,
  npsLink,
}: {
  parkId: string;
  npsLink?: string;
}) => {
  const { data } = useParkFacilities(parkId);
  const online = useIsOnline();

  if (!data) {
    return online ? null : (
      <p className={styles.note}>
        Open this trip online once to save park info.
      </p>
    );
  }

  const [nearest] = data.visitorCenters;
  const fuel = fuelNote(data);
  const hasPlaces = nearest || data.restrooms.length > 0;
  if (!hasPlaces && !fuel) return null;

  return (
    <section className={styles.section}>
      <h3 className={styles.heading}>In the park</h3>
      {hasPlaces && (
        <dl className={styles.list}>
          {nearest && (
            <>
              <dt>Visitor center</dt>
              <dd>
                <Place place={nearest} />
              </dd>
            </>
          )}
          {data.restrooms.length > 0 && (
            <>
              <dt>Restrooms</dt>
              {data.restrooms.map((restroom) => (
                <dd key={restroom.id}>
                  <Place place={restroom} />
                </dd>
              ))}
            </>
          )}
        </dl>
      )}
      {fuel && (
        <p className={styles.fuel}>
          <Linked url={npsLink}>{fuel}</Linked>
        </p>
      )}
      {data.stale && (
        <p className={styles.note}>Checked {checkedOn(data.checkedAt)}</p>
      )}
    </section>
  );
};

export default InThePark;

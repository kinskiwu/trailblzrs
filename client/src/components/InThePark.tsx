import { useIsOnline } from '../lib/useIsOnline';
import { formatVisitDate } from '../lib/visitDate';
import { useParkFacilities } from '../queries/parks';
import type { FacilityPlace } from '../types';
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

const Place = ({ place }: { place: FacilityPlace }) =>
  place.url && isTrustedUrl(place.url) ? (
    <a
      href={place.url}
      target='_blank'
      rel='noopener noreferrer'
    >
      {place.name}
    </a>
  ) : (
    place.name
  );

interface InTheParkProps {
  parkId: string;
  npsLink?: string;
}

const InThePark = ({ parkId, npsLink }: InTheParkProps) => {
  const { data, isError } = useParkFacilities(parkId);
  const online = useIsOnline();

  if (!data) {
    if (isError && npsLink) {
      return (
        <a
          href={npsLink}
          className={styles.fallback}
        >
          NPS website
        </a>
      );
    }
    return online ? null : (
      <p className={styles.note}>
        Open this trip online once to save park info.
      </p>
    );
  }

  const [nearest] = data.visitorCenters;
  if (!nearest && !data.restrooms.length) return null;

  return (
    <section className={styles.section}>
      <h3 className={styles.heading}>In the park</h3>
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
      {data.stale && (
        <p className={styles.note}>
          Checked {formatVisitDate(data.checkedAt.slice(0, 10))}
        </p>
      )}
    </section>
  );
};

export default InThePark;

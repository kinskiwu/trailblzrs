import { useState } from 'react';
import { useIsOnline } from '../lib/useIsOnline';
import { formatVisitDate } from '../lib/visitDate';
import { useParkFacilities } from '../queries/parks';
import type { Campground, FacilityPlace, ParkFacilities } from '../types';
import styles from './InThePark.module.css';

const TRUSTED_HOSTS = ['www.nps.gov', 'www.recreation.gov'];

const RECREATION_GOV_HOST = 'www.recreation.gov';

const COLLAPSED_CAMPGROUNDS = 3;

const trustedHost = (url: string) => {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && TRUSTED_HOSTS.includes(hostname)
      ? hostname
      : null;
  } catch {
    return null;
  }
};

const isTrustedUrl = (url: string) => trustedHost(url) !== null;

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

const listed = (values: string[]) => values.join(', ') || 'Not listed';

const CampgroundItem = ({
  campground: { name, sites, toilets, showers, water, cell, reservationUrl },
}: {
  campground: Campground;
}) => {
  const host = reservationUrl && trustedHost(reservationUrl);
  return (
    <li>
      <details className={styles.row}>
        <summary>
          <h5 className={styles.campgroundName}>{name}</h5>
          <span className={styles.count}>
            {sites === null ? 'Sites not listed' : `${sites} sites`}
          </span>
        </summary>
        <dl className={styles.list}>
          <dt>Toilets</dt>
          <dd>{listed(toilets)}</dd>
          <dt>Showers</dt>
          <dd>{listed(showers)}</dd>
          <dt>Drinking water</dt>
          <dd>{listed(water)}</dd>
          <dt>Cell service</dt>
          <dd>{cell ?? 'Not listed'}</dd>
        </dl>
        {host && (
          <a
            className={styles.book}
            href={reservationUrl}
            target='_blank'
            rel='noopener noreferrer'
          >
            {host === RECREATION_GOV_HOST
              ? 'Book on Recreation.gov'
              : 'Reservation info'}
          </a>
        )}
      </details>
    </li>
  );
};

const CampHere = ({
  campgrounds,
  campgroundsSyncedAt,
}: Pick<ParkFacilities, 'campgrounds' | 'campgroundsSyncedAt'>) => {
  const [showAll, setShowAll] = useState(false);
  if (!campgroundsSyncedAt) {
    return <p className={styles.note}>Campsite info not loaded yet</p>;
  }
  if (campgrounds.length === 0) {
    return <p className={styles.note}>This park has no NPS campgrounds.</p>;
  }
  const shown = showAll
    ? campgrounds
    : campgrounds.slice(0, COLLAPSED_CAMPGROUNDS);
  return (
    <>
      <ul className={styles.campgrounds}>
        {shown.map((campground) => (
          <CampgroundItem
            key={campground.id}
            campground={campground}
          />
        ))}
      </ul>
      {!showAll && campgrounds.length > shown.length && (
        <button
          type='button'
          className={styles.showAll}
          onClick={() => setShowAll(true)}
        >
          Show all ({campgrounds.length})
        </button>
      )}
    </>
  );
};

const PlaceGroup = ({
  label,
  places,
}: {
  label: string;
  places: FacilityPlace[];
}) => (
  <details className={styles.row}>
    <summary>{`${label} (${places.length})`}</summary>
    <ul className={styles.places}>
      {places.map((place) => (
        <li key={place.id}>
          <Place place={place} />
        </li>
      ))}
    </ul>
  </details>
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

  return (
    <section className={styles.section}>
      <h3 className={styles.heading}>In the park</h3>
      {nearest && (
        <dl className={styles.list}>
          <dt>Visitor center</dt>
          <dd>
            <Place place={nearest} />
          </dd>
        </dl>
      )}
      {data.restrooms.length > 0 && (
        <PlaceGroup
          label='Restrooms'
          places={data.restrooms}
        />
      )}
      {fuel && (
        <p className={styles.fuel}>
          <Linked url={npsLink}>{fuel}</Linked>
        </p>
      )}
      <h4 className={styles.subheading}>Camp here</h4>
      <CampHere
        campgrounds={data.campgrounds}
        campgroundsSyncedAt={data.campgroundsSyncedAt}
      />
      {data.stale && (
        <p className={styles.note}>Checked {checkedOn(data.checkedAt)}</p>
      )}
    </section>
  );
};

export default InThePark;

import { CARD_IMAGE_WIDTH, npsImageUrl } from '../lib/npsImage';
import type { Park } from '../types';
import HeartButton from './HeartButton';
import InThePark from './InThePark';
import Sheet from './Sheet';
import styles from './ParkDetail.module.css';

interface ParkDetailProps {
  park: Park;
  selected: boolean;
  onToggle: () => void;
  onClose: () => void;
}

const list = (items?: string[]) => items?.slice(0, 5).join(', ') || 'N/A';

const ParkDetail = ({ park, selected, onToggle, onClose }: ParkDetailProps) => (
  <Sheet
    title={park.name ?? 'Park'}
    onClose={onClose}
    historyEntry={false}
    action={
      <div className={styles.actions}>
        <HeartButton
          parkId={park.parkId}
          parkName={park.name ?? park.parkId}
        />
        <button
          type='button'
          className={styles.toggle}
          onClick={onToggle}
        >
          {selected ? 'Remove from trip' : 'Add to trip'}
        </button>
      </div>
    }
  >
    {park.image && (
      <figure className={styles.figure}>
        <img
          src={npsImageUrl(park.image, CARD_IMAGE_WIDTH)}
          alt={park.imageAlt ?? ''}
          decoding='async'
          className={styles.photo}
        />
        {park.imageCredit && (
          <figcaption className={styles.credit}>{park.imageCredit}</figcaption>
        )}
      </figure>
    )}
    <p className={styles.description}>{park.description}</p>
    <dl className={styles.facts}>
      <dt>Location</dt>
      <dd>{[park.city, park.state].filter(Boolean).join(', ') || 'N/A'}</dd>
      <dt>Activities</dt>
      <dd>{list(park.activities)}</dd>
      <dt>History</dt>
      <dd>{list(park.topics)}</dd>
    </dl>
    <InThePark
      parkId={park.parkId}
      npsLink={park.npsLink}
    />
    {park.npsLink && (
      <a
        href={park.npsLink}
        className={styles.link}
      >
        NPS website
      </a>
    )}
  </Sheet>
);

export default ParkDetail;

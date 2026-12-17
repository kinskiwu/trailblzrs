import { FACE_IMAGE_WIDTH, npsImageUrl } from '../lib/npsImage';
import { useParksByIds } from '../queries/parks';
import styles from './TripParkList.module.css';

interface TripParkListProps {
  parkIds: string[];
  onMove: (parkId: string, offset: -1 | 1) => void;
  onRemove: (parkId: string) => void;
}

const TripParkList = ({ parkIds, onMove, onRemove }: TripParkListProps) => {
  const { data: parks = [] } = useParksByIds(parkIds);

  return (
    <ol className={styles.list}>
      {parkIds.map((parkId, index) => {
        const park = parks.find((candidate) => candidate.parkId === parkId);
        const name = park?.name ?? parkId;
        return (
          <li
            key={parkId}
            className={styles.row}
          >
            <span className={styles.order}>{index + 1}</span>
            {park?.image ? (
              <img
                src={npsImageUrl(park.image, FACE_IMAGE_WIDTH)}
                alt=''
                className={styles.photo}
              />
            ) : (
              <span className={styles.photo} />
            )}
            <span className={styles.name}>{name}</span>
            <button
              type='button'
              className={styles.control}
              aria-label={`Move ${name} up`}
              disabled={index === 0}
              onClick={() => onMove(parkId, -1)}
            >
              &uarr;
            </button>
            <button
              type='button'
              className={styles.control}
              aria-label={`Move ${name} down`}
              disabled={index === parkIds.length - 1}
              onClick={() => onMove(parkId, 1)}
            >
              &darr;
            </button>
            <button
              type='button'
              className={styles.remove}
              aria-label={`Remove ${name}`}
              onClick={() => onRemove(parkId)}
            >
              &times;
            </button>
          </li>
        );
      })}
    </ol>
  );
};

export default TripParkList;

import { useEffect, useRef } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { FACE_IMAGE_WIDTH, npsImageUrl } from '../lib/npsImage';
import type { Park } from '../types';
import Sheet from './Sheet';
import styles from './PickedParksSheet.module.css';

interface PickedParksSheetProps {
  parks: Park[];
  onClose: () => void;
}

const PickedParksSheet = ({ parks, onClose }: PickedParksSheetProps) => {
  const { pickedParkIds, removePick } = useTripDraft();
  const listRef = useRef<HTMLOListElement>(null);
  const focusAfterRemove = useRef<number | null>(null);

  useEffect(() => {
    const index = focusAfterRemove.current;
    if (index === null) return;
    focusAfterRemove.current = null;
    const removeButtons = listRef.current?.querySelectorAll('button') ?? [];
    removeButtons[Math.min(index, removeButtons.length - 1)]?.focus();
  }, [pickedParkIds]);

  const remove = (parkId: string, index: number, close: () => void) => {
    if (pickedParkIds.length === 1) close();
    focusAfterRemove.current = index;
    removePick(parkId);
  };

  return (
    <Sheet
      title='Your picks'
      onClose={onClose}
    >
      {(close) => (
        <ol
          ref={listRef}
          className={styles.list}
        >
          {pickedParkIds.map((parkId, index) => {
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
                  className={styles.remove}
                  aria-label={`Remove ${name}`}
                  onClick={() => remove(parkId, index, close)}
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </Sheet>
  );
};

export default PickedParksSheet;

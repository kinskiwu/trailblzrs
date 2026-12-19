import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useState } from 'react';
import { FACE_IMAGE_WIDTH, npsImageUrl } from '../lib/npsImage';
import { useParksByIds } from '../queries/parks';
import type { Park } from '../types';
import styles from './TripParkList.module.css';

const POINTER_DRAG_DISTANCE_PX = 4;

interface TripParkListProps {
  parkIds: string[];
  onReorder: (parkIds: string[]) => void;
  onRemove: (parkId: string) => void;
}

interface ParkRowProps {
  parkId: string;
  park: Park | undefined;
  onRemove: (parkId: string) => void;
}

const ParkRow = ({ parkId, park, onRemove }: ParkRowProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: parkId });
  const [failedImage, setFailedImage] = useState<string>();
  const name = park?.name ?? parkId;
  const photo = park?.image !== failedImage ? park?.image : undefined;

  return (
    <li
      ref={setNodeRef}
      className={`${styles.row} ${isDragging ? styles.dragging : ''}`}
      style={{
        transform: transform
          ? `translate3d(0, ${transform.y}px, 0)`
          : undefined,
        transition,
      }}
    >
      <button
        type='button'
        ref={setActivatorNodeRef}
        className={styles.handle}
        {...attributes}
        {...listeners}
        aria-label={`Reorder ${name}`}
      >
        <svg
          viewBox='0 0 24 24'
          width='20'
          height='20'
          aria-hidden='true'
          fill='currentColor'
        >
          {[8, 12, 16].map((y) =>
            [9, 15].map((x) => (
              <circle
                key={`${x}-${y}`}
                cx={x}
                cy={y}
                r='1.5'
              />
            )),
          )}
        </svg>
      </button>
      {photo ? (
        <img
          src={npsImageUrl(photo, FACE_IMAGE_WIDTH)}
          alt=''
          className={styles.photo}
          onError={() => setFailedImage(photo)}
        />
      ) : (
        <span className={styles.photo} />
      )}
      <span className={styles.name}>{name}</span>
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
};

const TripParkList = ({ parkIds, onReorder, onRemove }: TripParkListProps) => {
  const { data: parks = [] } = useParksByIds(parkIds);
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: POINTER_DRAG_DISTANCE_PX },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const parkOf = (parkId: string | number) =>
    parks.find((candidate) => candidate.parkId === parkId);
  const nameOf = (parkId: string | number) =>
    parkOf(parkId)?.name ?? String(parkId);
  const positionOf = (parkId: string | number) =>
    `position ${parkIds.indexOf(String(parkId)) + 1} of ${parkIds.length}`;

  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Picked up ${nameOf(active.id)}, ${positionOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} is over ${positionOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} was moved to ${positionOf(over.id)}.`
        : undefined,
    onDragCancel: ({ active }) =>
      `Cancelled. ${nameOf(active.id)} is back in ${positionOf(active.id)}.`,
  };

  const reorder = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onReorder(
      arrayMove(
        parkIds,
        parkIds.indexOf(String(active.id)),
        parkIds.indexOf(String(over.id)),
      ),
    );
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{ announcements }}
      onDragEnd={reorder}
    >
      <SortableContext
        items={parkIds}
        strategy={verticalListSortingStrategy}
      >
        <ol className={styles.list}>
          {parkIds.map((parkId) => (
            <ParkRow
              key={parkId}
              parkId={parkId}
              park={parkOf(parkId)}
              onRemove={onRemove}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
};

export default TripParkList;

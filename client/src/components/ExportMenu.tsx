import { useState } from 'react';
import { toGpx, toIcs, type ExportStop } from '../lib/exportTrip';
import type { TripDay, TripRoute } from '../types';
import styles from './ExportMenu.module.css';

export interface ExportFile {
  name: string;
  type: string;
  content: string;
}

interface ShareTarget {
  share?: Navigator['share'];
  clipboard: Pick<Clipboard, 'writeText'>;
}

interface ExportMenuProps {
  tripId: string;
  trip: TripDay[];
  route?: TripRoute;
  stops: ExportStop[];
  target?: ShareTarget;
  download?: (file: ExportFile) => void;
}

type Notice = { kind: 'status' | 'alert'; text: string };

const downloadFile = ({ name, type, content }: ExportFile) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
};

const isCancelled = (error: unknown) =>
  error instanceof DOMException && error.name === 'AbortError';

const ExportMenu = ({
  tripId,
  trip,
  route,
  stops,
  target = navigator,
  download = downloadFile,
}: ExportMenuProps) => {
  const [notice, setNotice] = useState<Notice>();
  const startDate = trip.map((day) => day.date).sort()[0];

  const save = (file: ExportFile) => {
    setNotice(undefined);
    download(file);
  };

  const share = async () => {
    const url = `${window.location.origin}/trips/${tripId}`;
    setNotice(undefined);
    try {
      if (target.share) {
        await target.share({ title: 'Trailblzrs trip', url });
      } else {
        await target.clipboard.writeText(url);
        setNotice({ kind: 'status', text: 'Link copied' });
      }
    } catch (error) {
      if (!isCancelled(error)) {
        setNotice({ kind: 'alert', text: "Couldn't share the trip link." });
      }
    }
  };

  return (
    <div className={styles.menu}>
      <button onClick={share}>Share</button>
      {route && (
        <button
          onClick={() =>
            save({
              name: `trailblzrs-${startDate}.gpx`,
              type: 'application/gpx+xml',
              content: toGpx(route, stops),
            })
          }
        >
          Download GPX
        </button>
      )}
      <button
        onClick={() =>
          save({
            name: `trailblzrs-${startDate}.ics`,
            type: 'text/calendar',
            content: toIcs(trip, tripId),
          })
        }
      >
        Add to calendar
      </button>
      {notice && (
        <p
          role={notice.kind}
          className={styles.notice}
        >
          {notice.text}
        </p>
      )}
    </div>
  );
};

export default ExportMenu;

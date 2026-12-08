import { useState, type ReactNode } from 'react';
import {
  routeGoogleMapsUrls,
  toGpx,
  toIcs,
  type ExportStop,
} from '../lib/exportTrip';
import {
  shareTrip,
  type ShareNotice,
  type ShareTarget,
} from '../lib/shareTrip';
import type { TripDay, TripRoute } from '../types';
import { IconShare } from './icons';
import Sheet from './Sheet';
import styles from './ExportMenu.module.css';

export interface ExportFile {
  name: string;
  type: string;
  content: string;
}

interface ExportMenuProps {
  tripId: string;
  trip: TripDay[];
  route?: TripRoute;
  stops: ExportStop[];
  target?: ShareTarget;
  download?: (file: ExportFile) => void;
  leading?: ReactNode;
}

const downloadFile = ({ name, type, content }: ExportFile) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
};

const ExportMenu = ({
  tripId,
  trip,
  route,
  stops,
  target = navigator,
  download = downloadFile,
  leading,
}: ExportMenuProps) => {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<ShareNotice>();
  const startDate = trip.map((day) => day.date).sort()[0];
  const mapsUrls = route ? routeGoogleMapsUrls(route, stops) : [];

  const save = (file: ExportFile) => {
    setNotice(undefined);
    download(file);
  };

  const share = async () => {
    setNotice(undefined);
    setNotice(await shareTrip(tripId, target));
  };

  return (
    <div className={styles.menu}>
      {leading}
      <button
        type='button'
        className={styles.primary}
        onClick={() => setOpen(true)}
      >
        <IconShare />
        Share trip
      </button>
      {open && (
        <Sheet
          title='Share trip'
          onClose={() => setOpen(false)}
        >
          <div className={styles.items}>
            <button
              type='button'
              className={styles.item}
              onClick={share}
            >
              Share link
            </button>
            {stops.length > 0 && (
              <button
                type='button'
                className={styles.item}
                onClick={() =>
                  save({
                    name: `trailblzrs-${startDate}.gpx`,
                    type: 'application/gpx+xml',
                    content: toGpx(stops),
                  })
                }
              >
                Download GPX
              </button>
            )}
            {mapsUrls.map((url, index) => (
              <a
                key={url}
                href={url}
                target='_blank'
                rel='noopener noreferrer'
                className={styles.item}
              >
                {mapsUrls.length > 1
                  ? `Open in Google Maps, part ${index + 1} of ${mapsUrls.length}`
                  : 'Open in Google Maps'}
              </a>
            ))}
            <button
              type='button'
              className={styles.item}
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
          </div>
          {notice && (
            <p
              role={notice.kind}
              className={styles.notice}
            >
              {notice.text}
            </p>
          )}
        </Sheet>
      )}
    </div>
  );
};

export default ExportMenu;

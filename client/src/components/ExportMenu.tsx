import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  exportFileName,
  routeGoogleMapsUrls,
  toGpx,
  type ExportStop,
} from '../lib/exportTrip';
import {
  shareTrip,
  type ShareResult,
  type ShareTarget,
} from '../lib/shareTrip';
import { tripTitle } from '../lib/tripLabel';
import { useIsOnline } from '../lib/useIsOnline';
import type { DatedTripDay, TripRoute } from '../types';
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
  name?: string;
  trip: DatedTripDay[];
  route?: TripRoute;
  stops: ExportStop[];
  target?: ShareTarget;
  download?: (file: ExportFile) => void;
  loadIcs?: () => Promise<Pick<typeof import('../lib/exportIcs'), 'toIcs'>>;
  leading?: ReactNode;
}

const EXPORT_FAILED_MESSAGES = {
  offline: "Couldn't add to calendar offline. Connect, then try again.",
  online: "Couldn't add to calendar. Reload the page, then try again.",
};

const downloadFile = ({ name, type, content }: ExportFile) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
};

export const ShareNotice = ({ result }: { result?: ShareResult }) => {
  const fieldRef = useRef<HTMLInputElement>(null);
  const fieldId = useId();

  useEffect(() => {
    fieldRef.current?.focus();
  }, [result]);

  return (
    <>
      <p
        role='status'
        className={styles.notice}
      >
        {result?.kind === 'copied' && 'Link copied'}
      </p>
      {result?.kind === 'manual' && (
        <div className={styles.manual}>
          <label htmlFor={fieldId}>Trip link</label>
          <input
            ref={fieldRef}
            id={fieldId}
            readOnly
            value={result.url}
            aria-describedby={`${fieldId}-hint`}
            onFocus={(event) => event.currentTarget.select()}
          />
          <small id={`${fieldId}-hint`}>
            Copy this link to share the trip.
          </small>
        </div>
      )}
    </>
  );
};

const ExportMenu = ({
  tripId,
  name,
  trip,
  route,
  stops,
  target = navigator,
  download = downloadFile,
  loadIcs = () => import('../lib/exportIcs'),
  leading,
}: ExportMenuProps) => {
  const [open, setOpen] = useState(false);
  const [shareResult, setShareResult] = useState<ShareResult>();
  const [exportFailed, setExportFailed] = useState(false);
  const online = useIsOnline();
  const dates = trip.map((day) => day.date).sort();
  const startDate = dates[0];
  const title = tripTitle({
    name,
    startDate,
    endDate: dates[dates.length - 1],
  });
  const mapsUrls = route ? routeGoogleMapsUrls(route, stops) : [];

  const save = (file: ExportFile) => {
    setShareResult(undefined);
    setExportFailed(false);
    download(file);
  };

  const saveCalendar = async () => {
    const calendar = await loadIcs().catch(() => undefined);
    if (!calendar) {
      setShareResult(undefined);
      setExportFailed(true);
      return;
    }
    save({
      name: exportFileName(name, startDate, 'ics'),
      type: 'text/calendar',
      content: calendar.toIcs({ tripId, title, days: trip, route }),
    });
  };

  const share = async () => {
    setShareResult(undefined);
    setExportFailed(false);
    setShareResult(await shareTrip(tripId, title, target));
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
                    name: exportFileName(name, startDate, 'gpx'),
                    type: 'application/gpx+xml',
                    content: toGpx({ title, stops, route }),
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
              onClick={saveCalendar}
            >
              Add to calendar
            </button>
          </div>
          <ShareNotice result={shareResult} />
          {exportFailed && (
            <p
              role='alert'
              className={styles.notice}
            >
              {EXPORT_FAILED_MESSAGES[online ? 'online' : 'offline']}
            </p>
          )}
        </Sheet>
      )}
    </div>
  );
};

export default ExportMenu;

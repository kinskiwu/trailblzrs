import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useSheetHistoryEntry } from '../hooks/useSheetHistoryEntry';
import { useSheetDrag } from '../hooks/useSheetDrag';
import { IconClose } from './icons';
import styles from './Sheet.module.css';

type Slot = ReactNode | ((close: () => void) => ReactNode);

interface SheetProps {
  title: string;
  onClose: () => void;
  historyEntry?: boolean;
  action?: Slot;
  children: Slot;
}

// Overlapping sheets each make the page inert; the page wakes only when the last one closes.
const resolve = (slot: Slot, close: () => void) =>
  typeof slot === 'function' ? slot(close) : slot;

const inertHolds = new Map<Element, number>();

const Sheet = ({
  title,
  onClose,
  historyEntry = true,
  action,
  children,
}: SheetProps) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const requestClose = useSheetHistoryEntry(historyEntry, onClose);
  const requestCloseRef = useRef(requestClose);
  const dragHandlers = useSheetDrag(sheetRef, requestClose);

  useEffect(() => {
    requestCloseRef.current = requestClose;
  });

  useEffect(() => {
    const opener = document.activeElement;
    const pageBehind = [...document.body.children].filter(
      (element) =>
        element !== overlayRef.current &&
        (inertHolds.has(element) || !element.hasAttribute('inert')),
    );
    pageBehind.forEach((element) => {
      inertHolds.set(element, (inertHolds.get(element) ?? 0) + 1);
      element.setAttribute('inert', '');
    });
    sheetRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestCloseRef.current();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      pageBehind.forEach((element) => {
        const holds = (inertHolds.get(element) ?? 1) - 1;
        if (holds > 0) return inertHolds.set(element, holds);
        inertHolds.delete(element);
        element.removeAttribute('inert');
      });
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  return createPortal(
    <div
      ref={overlayRef}
      className={styles.overlay}
    >
      <div
        className={styles.backdrop}
        onClick={requestClose}
        aria-hidden='true'
      />
      <div
        ref={sheetRef}
        className={styles.sheet}
        role='dialog'
        aria-modal='true'
        aria-label={title}
        tabIndex={-1}
      >
        <div
          className={styles.handle}
          {...dragHandlers}
        >
          <span
            className={styles.grabber}
            data-grabber
            aria-hidden='true'
          />
          <div className={styles.header}>
            <h2 className={styles.title}>{title}</h2>
            <button
              type='button'
              className={styles.close}
              aria-label='Close'
              onClick={requestClose}
            >
              <IconClose />
            </button>
          </div>
        </div>
        <div className={styles.body}>{resolve(children, requestClose)}</div>
        {action && (
          <div className={styles.footer}>{resolve(action, requestClose)}</div>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default Sheet;

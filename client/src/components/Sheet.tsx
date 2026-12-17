import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styles from './Sheet.module.css';

interface SheetProps {
  title: string;
  closeLabel?: string;
  onClose: () => void;
  action?: ReactNode;
  children: ReactNode;
}

const Sheet = ({
  title,
  closeLabel = 'Done',
  onClose,
  action,
  children,
}: SheetProps) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement;
    const pageBehind = [...document.body.children].filter(
      (element) =>
        element !== overlayRef.current && !element.hasAttribute('inert'),
    );
    pageBehind.forEach((element) => element.setAttribute('inert', ''));
    sheetRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      pageBehind.forEach((element) => element.removeAttribute('inert'));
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
        onClick={onClose}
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
            onClick={onClose}
          >
            {closeLabel}
          </button>
        </div>
        <div className={styles.body}>{children}</div>
        {action && <div className={styles.footer}>{action}</div>}
      </div>
    </div>,
    document.body,
  );
};

export default Sheet;

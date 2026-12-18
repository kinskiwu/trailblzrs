import { useSyncExternalStore } from 'react';
import { IconToEnd, IconToTop } from './icons';
import styles from './ScrollJumpButtons.module.css';

const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'auto'
    : 'smooth';

const subscribeToScroll = (onChange: () => void) => {
  window.addEventListener('scroll', onChange, { passive: true });
  return () => window.removeEventListener('scroll', onChange);
};

const isPastOneScreen = () => window.scrollY > window.innerHeight;

const jumpToTop = () => {
  window.scrollTo({ top: 0, behavior: scrollBehavior() });
  document
    .querySelector<HTMLElement>('[data-list-top]')
    ?.focus({ preventScroll: true });
};

// Loaded pages stay as they are: the end is the "Show more" button or the end line, not the last park.
const jumpToEnd = () => {
  const end = document.querySelector<HTMLElement>('[data-list-end]');
  if (!end)
    return window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: scrollBehavior(),
    });
  end.scrollIntoView({ block: 'end', behavior: scrollBehavior() });
  end.focus({ preventScroll: true });
};

const ScrollJumpButtons = () => {
  const isPast = useSyncExternalStore(subscribeToScroll, isPastOneScreen);
  if (!isPast) return null;

  return (
    <div
      role='group'
      aria-label='Scroll'
      className={styles.jump}
    >
      <button
        type='button'
        className={styles.button}
        aria-label='Back to top'
        onClick={jumpToTop}
      >
        <IconToTop strokeWidth={1.5} />
      </button>
      <button
        type='button'
        className={styles.button}
        aria-label='Jump to end'
        onClick={jumpToEnd}
      >
        <IconToEnd strokeWidth={1.5} />
      </button>
    </div>
  );
};

export default ScrollJumpButtons;

import AccountSheet from '../components/AccountSheet';
import EmptyState from '../components/EmptyState';
import { usePageHeading } from '../lib/usePageHeading';
import styles from './NotFound.module.css';

const PAGE_TITLE = 'Page not found';

const NotFound = () => {
  const headingRef = usePageHeading(PAGE_TITLE);

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <AccountSheet />
      </header>
      <EmptyState
        size='full'
        art='lost'
        headingLevel='h1'
        headingRef={headingRef}
        heading="We can't find that page."
        body='The link may be old or mistyped.'
        action={{ label: 'Go home', to: '/' }}
      />
    </div>
  );
};

export default NotFound;

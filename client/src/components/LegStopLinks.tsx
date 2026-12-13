import { linksFor, type LegEnds } from '../lib/stopLinks';
import styles from './LegStopLinks.module.css';

const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' } as const;

const LegStopLinks = ({ ends }: { ends?: LegEnds }) => {
  const links = ends && linksFor(ends);
  if (!links) return null;
  return (
    <p className={styles.links}>
      <span>Open this drive</span>
      <a
        href={links.google}
        {...NEW_TAB}
      >
        {links.apple ? 'Google Maps' : 'Open in Google Maps'}
      </a>
      {links.apple && (
        <a
          href={links.apple}
          {...NEW_TAB}
        >
          Apple Maps
        </a>
      )}
    </p>
  );
};

export default LegStopLinks;

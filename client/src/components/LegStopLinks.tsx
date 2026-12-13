import { linksFor, type LegEnds } from '../lib/stopLinks';
import styles from './LegStopLinks.module.css';

const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' } as const;

interface LegStopLinksProps {
  ends?: LegEnds;
  destination: string;
}

const LegStopLinks = ({ ends, destination }: LegStopLinksProps) => {
  const links = ends && linksFor(ends);
  if (!links) return null;
  const googleText = links.apple ? 'Google Maps' : 'Open in Google Maps';
  return (
    <p className={styles.links}>
      <span>Open this drive</span>
      <a
        href={links.google}
        aria-label={`${googleText}: drive to ${destination}`}
        {...NEW_TAB}
      >
        {googleText}
      </a>
      {links.apple && (
        <a
          href={links.apple}
          aria-label={`Apple Maps: drive to ${destination}`}
          {...NEW_TAB}
        >
          Apple Maps
        </a>
      )}
    </p>
  );
};

export default LegStopLinks;

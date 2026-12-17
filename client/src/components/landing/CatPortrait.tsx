import catBed from '../../assets/landing/cat-bed.webp';
import catDriver from '../../assets/landing/cat-driver.webp';
import catMap from '../../assets/landing/cat-map.webp';
import styles from './CatPortrait.module.css';

const CATS = {
  driver: { src: catDriver, alt: 'The driving cat' },
  map: { src: catMap, alt: 'The map cat' },
  bed: { src: catBed, alt: 'The cat in the bed' },
};

export type CatName = keyof typeof CATS;
export const CAT_NAMES = Object.keys(CATS) as CatName[];

type Props = { cat: CatName; size?: 'sm' | 'md' | 'lg'; decorative?: boolean };

const CatPortrait = ({ cat, size = 'md', decorative = false }: Props) => (
  <img
    className={`${styles.portrait} ${styles[size]}`}
    src={CATS[cat].src}
    alt={decorative ? '' : CATS[cat].alt}
    width={160}
    height={160}
  />
);

export default CatPortrait;

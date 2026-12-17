import catBed from '../../assets/landing/cat-bed.webp';
import catDriver from '../../assets/landing/cat-driver.webp';
import catMap from '../../assets/landing/cat-map.webp';
import styles from './CatPortrait.module.css';

const CATS = {
  driver: { src: catDriver, name: 'Tamagotchi' },
  map: { src: catMap, name: 'Nami' },
  bed: { src: catBed, name: 'Maki' },
};

export type CatName = keyof typeof CATS;
export const CAT_NAMES = Object.keys(CATS) as CatName[];
export const catName = (cat: CatName) => CATS[cat].name;

type Props = { cat: CatName; size?: 'sm' | 'md' | 'lg'; decorative?: boolean };

const CatPortrait = ({ cat, size = 'md', decorative = false }: Props) => (
  <img
    className={`${styles.portrait} ${styles[size]}`}
    src={CATS[cat].src}
    alt={decorative ? '' : catName(cat)}
    width={160}
    height={160}
  />
);

export default CatPortrait;

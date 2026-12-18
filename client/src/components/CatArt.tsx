import asleep from '../assets/cats/asleep.svg';
import asleepStill from '../assets/cats/asleep-still.svg';
import driver from '../assets/cats/driver.svg';
import driverStill from '../assets/cats/driver-still.svg';
import fixing from '../assets/cats/fixing.svg';
import fixingStill from '../assets/cats/fixing-still.svg';
import hug from '../assets/cats/hug.svg';
import hugStill from '../assets/cats/hug-still.svg';
import lost from '../assets/cats/lost.svg';
import lostStill from '../assets/cats/lost-still.svg';
import pin from '../assets/cats/pin.svg';
import pinStill from '../assets/cats/pin-still.svg';
import search from '../assets/cats/search.svg';
import searchStill from '../assets/cats/search-still.svg';
import unplugged from '../assets/cats/unplugged.svg';
import unpluggedStill from '../assets/cats/unplugged-still.svg';
import styles from './CatArt.module.css';

const CATS = {
  asleep: { moving: asleep, still: asleepStill },
  driver: { moving: driver, still: driverStill },
  fixing: { moving: fixing, still: fixingStill },
  hug: { moving: hug, still: hugStill },
  lost: { moving: lost, still: lostStill },
  pin: { moving: pin, still: pinStill },
  search: { moving: search, still: searchStill },
  unplugged: { moving: unplugged, still: unpluggedStill },
};

export type CatArtName = keyof typeof CATS;

interface CatArtProps {
  cat: CatArtName;
  size: number;
  className?: string;
}

const CatArt = ({ cat, size, className = '' }: CatArtProps) => (
  <picture
    className={`${styles.art} ${className}`}
    data-cat={cat}
  >
    <source
      srcSet={CATS[cat].still}
      media='(prefers-reduced-motion: reduce)'
    />
    <img
      src={CATS[cat].moving}
      alt=''
      width={size}
      height={size}
    />
  </picture>
);

export default CatArt;

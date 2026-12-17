import type { ReactNode } from 'react';
import scene from '../../assets/landing/scene.webp';
import stickerPaw from '../../assets/landing/sticker-paw.webp';
import stickerSun from '../../assets/landing/sticker-sun.webp';
import CatPortrait from './CatPortrait';
import styles from './PhoneHero.module.css';

type Props = { title: ReactNode; onSignIn: () => void };

const PhoneHero = ({ title, onSignIn }: Props) => (
  <>
    <div className={styles.bar}>
      <picture>
        <source
          media='(prefers-color-scheme: dark)'
          srcSet='/icons/logo-dark-96.png'
        />
        <img
          className={styles.logo}
          src='/icons/logo-light-96.png'
          width={40}
          height={40}
          alt=''
        />
      </picture>
      {title}
      <button
        type='button'
        className={styles.opener}
        onClick={onSignIn}
      >
        Sign in
      </button>
    </div>
    <div className={styles.stage}>
      <img
        className={styles.scene}
        src={scene}
        alt=''
        width={670}
        height={500}
      />
      <img
        className={`${styles.sticker} ${styles.paw}`}
        src={stickerPaw}
        alt=''
        width={110}
        height={110}
      />
      <img
        className={`${styles.sticker} ${styles.sun}`}
        src={stickerSun}
        alt=''
        width={200}
        height={135}
      />
      <span className={`${styles.cat} ${styles.driver}`}>
        <CatPortrait
          cat='driver'
          size='lg'
          decorative
        />
      </span>
      <span className={`${styles.cat} ${styles.bed}`}>
        <CatPortrait
          cat='bed'
          size='lg'
          decorative
        />
      </span>
    </div>
  </>
);

export default PhoneHero;

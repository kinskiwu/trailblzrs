import styles from './LandingFooter.module.css';

const GITHUB_URL = 'https://github.com/kinskiwu';

const LandingFooter = () => (
  <footer className={styles.footer}>
    Designed and built by <a href={GITHUB_URL}>Kinski Wu</a>
  </footer>
);

export default LandingFooter;

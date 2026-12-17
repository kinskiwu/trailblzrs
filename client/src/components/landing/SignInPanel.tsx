import SignInForm from '../SignInForm';
import CatPortrait, { CAT_NAMES } from './CatPortrait';
import styles from './SignInPanel.module.css';

export const WELCOME_TITLE = 'Welcome back';
const ADMIN_COPY = "Invite only. Reach out to your family's admin.";

const SignInPanel = ({ showTitle = true }: { showTitle?: boolean }) => (
  <div className={styles.panel}>
    <div className={styles.portraits}>
      {CAT_NAMES.map((cat) => (
        <CatPortrait
          key={cat}
          cat={cat}
          decorative
        />
      ))}
    </div>
    {showTitle && <h2 className={styles.title}>{WELCOME_TITLE}</h2>}
    <p className={styles.copy}>{ADMIN_COPY}</p>
    <SignInForm />
  </div>
);

export default SignInPanel;

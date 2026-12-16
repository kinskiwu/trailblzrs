import { useLayoutEffect, useState, type FormEvent } from 'react';
import { httpStatusOf } from '../lib/httpStatusOf';
import { isNetworkError } from '../lib/isNetworkError';
import { usePageHeading } from '../lib/usePageHeading';
import { useSignIn } from '../queries/auth';
import styles from './SignIn.module.css';

const ADMIN_COPY =
  "Accounts are added by your family's admin. Forgot your password? Ask them to reset it.";

// Better Auth answers a wrong password and an unknown email with the same 401.
const FAILURE_BY_STATUS: Partial<Record<number, string>> = {
  401: "That email and password don't match.",
  429: 'Too many tries. Wait a few seconds, then try again.',
};
const UNAVAILABLE = "Couldn't sign in. Try again in a moment.";
const UNREACHABLE =
  "Couldn't reach Trailblzrs. Check your connection and try again.";

const failureMessage = (error: unknown) =>
  FAILURE_BY_STATUS[httpStatusOf(error) ?? 0] ??
  (isNetworkError(error) ? UNREACHABLE : UNAVAILABLE);

const SignIn = () => {
  const signIn = useSignIn();
  const headingRef = usePageHeading('Sign in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // AuthGate swaps in the app without a navigation, so the app would keep this page's scroll.
  useLayoutEffect(() => () => window.scrollTo(0, 0), []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    signIn.mutate({ email, password });
  };

  return (
    <main className={styles.screen}>
      <form
        className={styles.form}
        onSubmit={submit}
      >
        <h1
          ref={headingRef}
          tabIndex={-1}
          className={styles.title}
        >
          Trailblzrs
        </h1>
        <label className={styles.field}>
          Email
          <input
            type='email'
            name='email'
            autoComplete='username'
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className={styles.field}>
          Password
          <input
            type='password'
            name='password'
            autoComplete='current-password'
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {signIn.isError && (
          <p
            role='alert'
            className={styles.error}
          >
            {failureMessage(signIn.error)}
          </p>
        )}
        <button
          type='submit'
          className={styles.submit}
          disabled={signIn.isPending}
        >
          Sign in
        </button>
        <p className={styles.help}>{ADMIN_COPY}</p>
      </form>
    </main>
  );
};

export default SignIn;

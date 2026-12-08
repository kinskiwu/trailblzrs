import { betterAuth } from 'better-auth';
import { mongodbAdapter } from '@better-auth/mongo-adapter';

const SESSION_LIFETIME_SECONDS = 30 * 24 * 60 * 60;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

export interface AuthOptions {
  db: Parameters<typeof mongodbAdapter>[0];
  secret: string;
  baseUrl: string;
  trustedOrigins: string[];
}

export const createAuth = ({
  db,
  secret,
  baseUrl,
  trustedOrigins,
}: AuthOptions) =>
  betterAuth({
    database: mongodbAdapter(db),
    secret,
    baseURL: baseUrl,
    trustedOrigins,
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: MAX_PASSWORD_LENGTH,
    },
    session: { expiresIn: SESSION_LIFETIME_SECONDS },
  });

export type Auth = ReturnType<typeof createAuth>;

/** What the app needs from Better Auth: the HTTP handler and the session lookup. */
export type AuthPort = Pick<Auth, 'handler'> & {
  api: Pick<Auth['api'], 'getSession'>;
};

export interface SessionUser {
  userId: string;
  name: string;
}

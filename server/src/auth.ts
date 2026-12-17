import { betterAuth } from 'better-auth';
import { mongodbAdapter } from '@better-auth/mongo-adapter';

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

const isTheme = (value: unknown): value is Theme =>
  THEMES.includes(value as Theme);

// Better Auth does not check the values of a literal-array field on update, so a Standard Schema does (https://standardschema.dev).
const themeSchema = {
  '~standard': {
    version: 1 as const,
    vendor: 'trailblzrs',
    validate: (value: unknown) =>
      isTheme(value)
        ? { value }
        : { issues: [{ message: `theme must be one of ${THEMES.join(', ')}` }] },
  },
};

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
    user: {
      additionalFields: {
        theme: {
          type: [...THEMES],
          defaultValue: 'system' satisfies Theme,
          required: false,
          input: true,
          validator: { input: themeSchema },
        },
      },
    },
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

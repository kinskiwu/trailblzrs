import { APIError, betterAuth } from 'better-auth';
import { mongodbAdapter } from '@better-auth/mongo-adapter';

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

const isTheme = (value: unknown): value is Theme =>
  THEMES.includes(value as Theme);

// Better Auth does not check the values of a literal-array field on update, so a Standard Schema does (https://standardschema.dev).
const themeSchema = {
  '~standard': {
    version: 1 as const,
    vendor: 'roadies',
    validate: (value: unknown) =>
      isTheme(value)
        ? { value }
        : { issues: [{ message: `theme must be one of ${THEMES.join(', ')}` }] },
  },
};

const SESSION_LIFETIME_SECONDS = 30 * 24 * 60 * 60;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
// Match NAME_MAX_LENGTH in client/src/components/NameEditor.tsx.
const MAX_USER_NAME_LENGTH = 60;

const trimmedName = (value: unknown): string => {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || name.length > MAX_USER_NAME_LENGTH)
    throw new APIError('BAD_REQUEST', {
      message: `name must be 1 to ${MAX_USER_NAME_LENGTH} characters`,
    });
  return name;
};

const checkedUserUpdate = async (user: { name?: unknown; image?: unknown }) => {
  // No form sends a photo.
  if (user.image !== undefined)
    throw new APIError('BAD_REQUEST', { message: 'image cannot be changed' });
  // A theme change passes name as undefined.
  return user.name === undefined
    ? undefined
    : { data: { name: trimmedName(user.name) } };
};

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
    disabledPaths: ['/verify-password'],
    databaseHooks: {
      user: {
        update: {
          before: checkedUserUpdate,
        },
      },
    },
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

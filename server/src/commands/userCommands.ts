import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '../auth.js';
import { errorMessage } from '../errors.js';

export const DEV_USER_EMAIL = 'dev@roadies.test';
const DEV_USER_NAME = 'Dev User';
const CREDENTIAL_PROVIDER = 'credential';
const PROVISIONING_SOURCE = { method: 'admin' };

/** The slice of Better Auth's `$context` that the user commands use. */
export interface UserAdminContext {
  internalAdapter: {
    findUserByEmail(
      email: string,
    ): Promise<{ user: { id: string; name: string } } | null>;
    createUser(
      user: { email: string; name: string; emailVerified: boolean },
      source: { method: string },
    ): Promise<{ id: string }>;
    findCredentialAccount(userId: string): Promise<unknown>;
    linkAccount(account: {
      userId: string;
      providerId: string;
      accountId: string;
      password: string;
    }): Promise<unknown>;
    updatePassword(userId: string, password: string): Promise<void>;
    deleteUserSessions(userId: string): Promise<void>;
  };
  password: { hash(password: string): Promise<string> };
}

const normalizeEmail = (email: string): string => {
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(normalized)) {
    throw new Error('Enter a valid email');
  }
  return normalized;
};

const assertPasswordLength = (password: string) => {
  if (
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    throw new Error(
      `Password must be ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters`,
    );
  }
};

const setPassword = async (
  { internalAdapter, password: hasher }: UserAdminContext,
  userId: string,
  password: string,
) => {
  const hash = await hasher.hash(password);
  if (await internalAdapter.findCredentialAccount(userId)) {
    await internalAdapter.updatePassword(userId, hash);
    return;
  }
  await internalAdapter.linkAccount({
    userId,
    providerId: CREDENTIAL_PROVIDER,
    accountId: userId,
    password: hash,
  });
};

const createUserWithPassword = async (
  context: UserAdminContext,
  user: { email: string; name: string; password: string },
) => {
  const created = await context.internalAdapter.createUser(
    { email: user.email, name: user.name, emailVerified: false },
    PROVISIONING_SOURCE,
  );
  await setPassword(context, created.id, user.password);
};

export const addUser = async (
  context: UserAdminContext,
  input: { email: string; name: string; password: string },
) => {
  const email = normalizeEmail(input.email);
  assertPasswordLength(input.password);
  if (await context.internalAdapter.findUserByEmail(email)) {
    throw new Error(`${email} already has an account`);
  }
  await createUserWithPassword(context, { ...input, email });
};

export const resetPassword = async (
  context: UserAdminContext,
  input: { email: string; password: string },
) => {
  const email = normalizeEmail(input.email);
  assertPasswordLength(input.password);
  const found = await context.internalAdapter.findUserByEmail(email);
  if (!found) throw new Error(`No user with email ${email}`);
  await setPassword(context, found.user.id, input.password);
  try {
    await context.internalAdapter.deleteUserSessions(found.user.id);
  } catch (cause) {
    throw new Error(
      `The password was changed, but the old sessions may still be open. Run the command again to sign the user out. Cause: ${errorMessage(cause)}`,
      { cause },
    );
  }
};

export const seedDevUser = async (
  context: UserAdminContext,
  { isProduction, password }: { isProduction: boolean; password?: string },
) => {
  if (isProduction) throw new Error('seed:dev refuses to run in production');
  if (!password) throw new Error('DEV_USER_PASSWORD is not set');
  assertPasswordLength(password);
  const found = await context.internalAdapter.findUserByEmail(DEV_USER_EMAIL);
  if (found) {
    await setPassword(context, found.user.id, password);
    return;
  }
  await createUserWithPassword(context, {
    email: DEV_USER_EMAIL,
    name: DEV_USER_NAME,
    password,
  });
};

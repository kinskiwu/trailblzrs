import { jest } from '@jest/globals';
import {
  addUser,
  resetPassword,
  seedDevUser,
  DEV_USER_EMAIL,
  type UserAdminContext,
} from '../src/commands/userCommands.js';

const buildContext = (existingUserId: string | null = null) => {
  const internalAdapter = {
    findUserByEmail: jest.fn<
      UserAdminContext['internalAdapter']['findUserByEmail']
    >(async () =>
      existingUserId
        ? { user: { id: existingUserId, name: 'Existing' } }
        : null,
    ),
    createUser: jest.fn<UserAdminContext['internalAdapter']['createUser']>(
      async () => ({ id: 'new-id' }),
    ),
    findCredentialAccount: jest.fn<
      UserAdminContext['internalAdapter']['findCredentialAccount']
    >(async () => null),
    linkAccount: jest.fn<UserAdminContext['internalAdapter']['linkAccount']>(
      async () => ({}),
    ),
    updatePassword: jest.fn<
      UserAdminContext['internalAdapter']['updatePassword']
    >(async () => undefined),
    deleteUserSessions: jest.fn<
      UserAdminContext['internalAdapter']['deleteUserSessions']
    >(async () => undefined),
  };
  const context: UserAdminContext = {
    internalAdapter,
    password: { hash: async (password) => `hashed:${password}` },
  };
  return { context, internalAdapter };
};

describe('addUser', () => {
  test('creates the user with a lowercased email and a credential account', async () => {
    const { context, internalAdapter } = buildContext();

    await addUser(context, {
      email: 'Ana@Example.com',
      name: 'Ana Wu',
      password: 'correct horse',
    });

    expect(internalAdapter.createUser).toHaveBeenCalledWith(
      { email: 'ana@example.com', name: 'Ana Wu', emailVerified: false },
      { method: 'admin' },
    );
    expect(internalAdapter.linkAccount).toHaveBeenCalledWith({
      userId: 'new-id',
      providerId: 'credential',
      accountId: 'new-id',
      password: 'hashed:correct horse',
    });
  });

  test.each([
    ['short', 'a'.repeat(7)],
    ['long', 'a'.repeat(129)],
  ])('rejects a %s password and creates nothing', async (_label, password) => {
    const { context, internalAdapter } = buildContext();

    await expect(
      addUser(context, { email: 'a@b.co', name: 'A', password }),
    ).rejects.toThrow('Password must be 8 to 128 characters');
    expect(internalAdapter.createUser).not.toHaveBeenCalled();
  });

  test('refuses an email that already has a user', async () => {
    const { context, internalAdapter } = buildContext('existing');

    await expect(
      addUser(context, { email: 'a@b.co', name: 'A', password: 'password1' }),
    ).rejects.toThrow('a@b.co already has an account');
    expect(internalAdapter.createUser).not.toHaveBeenCalled();
  });

  test('rejects an email without an @', async () => {
    const { context } = buildContext();

    await expect(
      addUser(context, { email: 'nope', name: 'A', password: 'password1' }),
    ).rejects.toThrow('Enter a valid email');
  });
});

describe('resetPassword', () => {
  test('replaces the hash on the existing credential account', async () => {
    const { context, internalAdapter } = buildContext('u1');
    internalAdapter.findCredentialAccount.mockResolvedValue({ id: 'acc' });

    await resetPassword(context, { email: 'a@b.co', password: 'new password' });

    expect(internalAdapter.updatePassword).toHaveBeenCalledWith(
      'u1',
      'hashed:new password',
    );
    expect(internalAdapter.linkAccount).not.toHaveBeenCalled();
  });

  test('adds the credential account when the user has none', async () => {
    const { context, internalAdapter } = buildContext('u1');

    await resetPassword(context, { email: 'a@b.co', password: 'new password' });

    expect(internalAdapter.linkAccount).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1', providerId: 'credential' }),
    );
  });

  test('ends all the sessions of the user after storing the password', async () => {
    const { context, internalAdapter } = buildContext('u1');
    internalAdapter.findCredentialAccount.mockResolvedValue({ id: 'acc' });

    await resetPassword(context, { email: 'a@b.co', password: 'new password' });

    expect(internalAdapter.deleteUserSessions).toHaveBeenCalledWith('u1');
    expect(
      internalAdapter.updatePassword.mock.invocationCallOrder[0],
    ).toBeLessThan(
      internalAdapter.deleteUserSessions.mock.invocationCallOrder[0],
    );
  });

  test('fails when the sessions cannot be ended', async () => {
    const { context, internalAdapter } = buildContext('u1');
    internalAdapter.deleteUserSessions.mockRejectedValue(new Error('db down'));

    await expect(
      resetPassword(context, { email: 'a@b.co', password: 'new password' }),
    ).rejects.toMatchObject({
      message:
        'The password was changed, but the old sessions may still be open. Run the command again to sign the user out. Cause: db down',
      cause: new Error('db down'),
    });
  });

  test('refuses an unknown email', async () => {
    const { context } = buildContext();

    await expect(
      resetPassword(context, { email: 'a@b.co', password: 'new password' }),
    ).rejects.toThrow('No user with email a@b.co');
  });
});

describe('seedDevUser', () => {
  test('throws in production and touches nothing', async () => {
    const { context, internalAdapter } = buildContext();

    await expect(
      seedDevUser(context, { isProduction: true, password: 'password1' }),
    ).rejects.toThrow('seed:dev refuses to run in production');
    expect(internalAdapter.findUserByEmail).not.toHaveBeenCalled();
  });

  test('throws when DEV_USER_PASSWORD is not set', async () => {
    const { context } = buildContext();

    await expect(
      seedDevUser(context, { isProduction: false, password: undefined }),
    ).rejects.toThrow('DEV_USER_PASSWORD is not set');
  });

  test('creates the dev user', async () => {
    const { context, internalAdapter } = buildContext();

    await seedDevUser(context, { isProduction: false, password: 'password1' });

    expect(internalAdapter.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ email: DEV_USER_EMAIL }),
      { method: 'admin' },
    );
  });

  test('updates the password of an existing dev user instead of creating one', async () => {
    const { context, internalAdapter } = buildContext('dev-id');
    internalAdapter.findCredentialAccount.mockResolvedValue({ id: 'acc' });

    await seedDevUser(context, { isProduction: false, password: 'password1' });

    expect(internalAdapter.createUser).not.toHaveBeenCalled();
    expect(internalAdapter.updatePassword).toHaveBeenCalledWith(
      'dev-id',
      'hashed:password1',
    );
  });
});

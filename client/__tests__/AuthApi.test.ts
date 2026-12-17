import { AuthApi } from '../src/api/AuthApi';

const betterAuthUser = { id: 'u1', name: 'Ana Wu', email: 'ana@example.com' };

describe('AuthApi', () => {
  test('getSession reads the cookie session within 4 s and returns the user', async () => {
    const http = {
      get: jest.fn().mockResolvedValue({
        data: { session: { id: 's1' }, user: betterAuthUser },
      }),
      post: jest.fn(),
    };

    const user = await new AuthApi(http).getSession();

    expect(http.get).toHaveBeenCalledWith('/api/auth/get-session', {
      timeout: 4000,
    });
    expect(user).toEqual({ userId: 'u1', name: 'Ana Wu', theme: 'system' });
  });

  test('getSession returns null when Better Auth has no session', async () => {
    const http = {
      get: jest.fn().mockResolvedValue({ data: null }),
      post: jest.fn(),
    };

    await expect(new AuthApi(http).getSession()).resolves.toBeNull();
  });

  test('signIn posts the credentials and returns the user', async () => {
    const http = {
      get: jest.fn(),
      post: jest
        .fn()
        .mockResolvedValue({ data: { token: 't', user: betterAuthUser } }),
    };

    const user = await new AuthApi(http).signIn('ana@example.com', 'secret-pw');

    expect(http.post).toHaveBeenCalledWith('/api/auth/sign-in/email', {
      email: 'ana@example.com',
      password: 'secret-pw',
    });
    expect(user).toEqual({ userId: 'u1', name: 'Ana Wu', theme: 'system' });
  });

  test('signOut posts to the sign-out path', async () => {
    const http = {
      get: jest.fn(),
      post: jest.fn().mockResolvedValue({ data: { success: true } }),
    };

    await new AuthApi(http).signOut();

    expect(http.post).toHaveBeenCalledWith('/api/auth/sign-out');
  });

  test('getSession returns the stored theme', async () => {
    const http = {
      get: jest.fn().mockResolvedValue({
        data: { user: { ...betterAuthUser, theme: 'dark' } },
      }),
      post: jest.fn(),
    };

    await expect(new AuthApi(http).getSession()).resolves.toMatchObject({
      theme: 'dark',
    });
  });

  test.each([
    ['updateName', ['Ana W'], { name: 'Ana W' }],
    ['updateTheme', ['dark'], { theme: 'dark' }],
  ] as const)(
    '%s posts the field to update-user',
    async (method, args, body) => {
      const http = { get: jest.fn(), post: jest.fn().mockResolvedValue({}) };

      await (new AuthApi(http)[method] as (value: string) => Promise<void>)(
        args[0],
      );

      expect(http.post).toHaveBeenCalledWith('/api/auth/update-user', body);
    },
  );

  test('changePassword sends both passwords and signs out the other sessions', async () => {
    const http = { get: jest.fn(), post: jest.fn().mockResolvedValue({}) };

    await new AuthApi(http).changePassword('old-pw-123', 'new-pw-1234');

    expect(http.post).toHaveBeenCalledWith('/api/auth/change-password', {
      currentPassword: 'old-pw-123',
      newPassword: 'new-pw-1234',
      revokeOtherSessions: true,
    });
  });
});

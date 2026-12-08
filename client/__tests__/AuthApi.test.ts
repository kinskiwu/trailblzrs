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
    expect(user).toEqual({ userId: 'u1', name: 'Ana Wu' });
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
    expect(user).toEqual({ userId: 'u1', name: 'Ana Wu' });
  });

  test('signOut posts to the sign-out path', async () => {
    const http = {
      get: jest.fn(),
      post: jest.fn().mockResolvedValue({ data: { success: true } }),
    };

    await new AuthApi(http).signOut();

    expect(http.post).toHaveBeenCalledWith('/api/auth/sign-out');
  });
});

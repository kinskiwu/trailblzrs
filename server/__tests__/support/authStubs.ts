import type { AuthPort, SessionUser } from '../../src/auth.js';

const stubAuth = (
  userFor: (headers: Headers) => SessionUser | null,
): AuthPort =>
  ({
    handler: async () => new Response(null, { status: 404 }),
    api: {
      getSession: async ({ headers }: { headers: Headers }) => {
        const user = userFor(headers);
        return user && { user: { id: user.userId, name: user.name } };
      },
    },
  }) as unknown as AuthPort;

export const signedInAuth = (user: SessionUser): AuthPort =>
  stubAuth(() => user);

export const signedOutAuth = (): AuthPort => stubAuth(() => null);

/** Signs in as the user named by the `x-test-user` request header. */
export const signedInAsHeaderUser = (): AuthPort =>
  stubAuth((headers) => {
    const name = headers.get('x-test-user');
    return name ? { userId: name, name } : null;
  });

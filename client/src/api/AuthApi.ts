import axios from 'axios';

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export interface SessionUser {
  userId: string;
  name: string;
  theme: Theme;
}

interface BetterAuthUser {
  id: string;
  name: string;
  theme?: Theme;
}

const SESSION_TIMEOUT_MS = 4000;

const toSessionUser = ({ id, name, theme }: BetterAuthUser): SessionUser => ({
  userId: id,
  name,
  theme: theme ?? 'system',
});

export class AuthApi {
  constructor(private http: Pick<typeof axios, 'get' | 'post'> = axios) {}

  async getSession(): Promise<SessionUser | null> {
    const { data } = await this.http.get<{ user: BetterAuthUser } | null>(
      '/api/auth/get-session',
      { timeout: SESSION_TIMEOUT_MS },
    );
    return data ? toSessionUser(data.user) : null;
  }

  async signIn(email: string, password: string): Promise<SessionUser> {
    const { data } = await this.http.post<{ user: BetterAuthUser }>(
      '/api/auth/sign-in/email',
      { email, password },
    );
    return toSessionUser(data.user);
  }

  async signOut(): Promise<void> {
    await this.http.post('/api/auth/sign-out');
  }

  async updateName(name: string): Promise<void> {
    await this.http.post('/api/auth/update-user', { name });
  }

  async updateTheme(theme: Theme): Promise<void> {
    await this.http.post('/api/auth/update-user', { theme });
  }

  async changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    await this.http.post('/api/auth/change-password', {
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    });
  }
}

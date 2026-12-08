import axios from 'axios';

export interface SessionUser {
  userId: string;
  name: string;
}

interface BetterAuthUser {
  id: string;
  name: string;
}

const SESSION_TIMEOUT_MS = 4000;

const toSessionUser = ({ id, name }: BetterAuthUser): SessionUser => ({
  userId: id,
  name,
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
}

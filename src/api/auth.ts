import { readJson } from './client';

export interface Session {
  readonly username: string;
  readonly token: string;
}

interface TokenResponse {
  readonly accessToken: string;
  readonly tokenType: string;
  readonly expiresInSeconds: number;
}

const SESSION_KEY = 'fiapx.session';

export class AuthApi {
  constructor(private readonly baseUrl: string) {}

  async register(username: string, email: string, password: string): Promise<void> {
    await readJson<unknown>(
      await fetch(`${this.baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password }),
      }),
    );
  }

  async login(username: string, password: string): Promise<Session> {
    const issued = await readJson<TokenResponse>(
      await fetch(`${this.baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      }),
    );
    return { username, token: issued.accessToken };
  }
}

// sessionStorage, e nao localStorage: o token sobrevive a um F5 no meio da demo e morre com a
// aba. Em localStorage ele ficaria na maquina depois de fechado o navegador.
export function readSession(): Session | null {
  const stored = sessionStorage.getItem(SESSION_KEY);
  if (stored === null) {
    return null;
  }
  try {
    return JSON.parse(stored) as Session;
  } catch {
    return null;
  }
}

export function rememberSession(session: Session | null): void {
  if (session === null) {
    sessionStorage.removeItem(SESSION_KEY);
    return;
  }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

import { useState } from 'react';
import type { AuthApi, Session } from '../api/auth';
import { ApiFailure } from '../api/client';

interface Props {
  auth: AuthApi;
  onSignedIn: (session: Session) => void;
}

type Mode = 'login' | 'register';
type Phase = 'idle' | 'submitting';

const SUBMIT_LABELS: Record<Mode, Record<Phase, string>> = {
  login: { idle: 'Entrar', submitting: 'Entrando…' },
  register: { idle: 'Criar conta', submitting: 'Criando…' },
};

export function LoginPanel({ auth, onSignedIn }: Props) {
  const [mode, setMode] = useState<Mode>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [failure, setFailure] = useState<string | null>(null);

  const busy = phase !== 'idle';
  const incomplete = username === '' || password === '' || (mode === 'register' && email === '');

  async function submit() {
    setFailure(null);
    setPhase('submitting');
    try {
      if (mode === 'register') {
        await auth.register(username, email, password);
      }
      const session = await auth.login(username, password);
      setPhase('idle');
      onSignedIn(session);
    } catch (error) {
      setFailure(error instanceof ApiFailure ? error.message : 'falha inesperada na autenticação');
      setPhase('idle');
    }
  }

  return (
    <section className="panel">
      <h2>{mode === 'login' ? 'Entrar' : 'Criar conta'}</h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label htmlFor="login-username">Usuário</label>
        <input
          id="login-username"
          type="text"
          autoComplete="username"
          disabled={busy}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />

        {mode === 'register' && (
          <>
            <label htmlFor="login-email">E-mail</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              disabled={busy}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </>
        )}

        <label htmlFor="login-password">Senha</label>
        <input
          id="login-password"
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          disabled={busy}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        <button type="submit" disabled={busy || incomplete}>
          {SUBMIT_LABELS[mode][phase]}
        </button>
      </form>

      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setMode(mode === 'login' ? 'register' : 'login');
          setFailure(null);
        }}
      >
        {mode === 'login' ? 'Não tenho conta' : 'Já tenho conta'}
      </button>

      {failure !== null && (
        <p className="failure" role="alert">
          {failure}
        </p>
      )}
    </section>
  );
}

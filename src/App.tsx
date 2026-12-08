import { useMemo, useState } from 'react';
import { AuthApi, readSession, rememberSession, type Session } from './api/auth';
import { LoginPanel } from './components/LoginPanel';
import { Workspace } from './components/Workspace';

interface Props {
  baseUrl: string;
  pollIntervalMs?: number;
}

export function App({ baseUrl, pollIntervalMs }: Props) {
  const auth = useMemo(() => new AuthApi(baseUrl), [baseUrl]);
  const [session, setSession] = useState<Session | null>(readSession);

  function signIn(next: Session) {
    rememberSession(next);
    setSession(next);
  }

  function signOut() {
    rememberSession(null);
    setSession(null);
  }

  if (session === null) {
    return (
      <main>
        <header>
          <h1>FIAP X</h1>
          <p>Entre para enviar vídeos e baixar o pacote de quadros.</p>
        </header>
        <LoginPanel auth={auth} onSignedIn={signIn} />
      </main>
    );
  }

  return (
    <Workspace
      baseUrl={baseUrl}
      session={session}
      onSignOut={signOut}
      pollIntervalMs={pollIntervalMs}
    />
  );
}

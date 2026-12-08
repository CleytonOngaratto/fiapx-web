import { useMemo } from 'react';
import type { Session } from '../api/auth';
import { VideoApi } from '../api/client';
import { UploadPanel } from './UploadPanel';
import { VideoList } from './VideoList';
import { useVideos } from '../hooks/useVideos';

interface Props {
  baseUrl: string;
  session: Session;
  onSignOut: () => void;
  pollIntervalMs?: number;
}

export function Workspace({ baseUrl, session, onSignOut, pollIntervalMs = 2000 }: Props) {
  const api = useMemo(() => new VideoApi(baseUrl, session.token), [baseUrl, session.token]);
  const { videos, failure, refresh } = useVideos(api, pollIntervalMs);

  return (
    <main>
      <header>
        <h1>FIAP X</h1>
        <p>
          Envie um vídeo e baixe o pacote de quadros. Usuário: <strong>{session.username}</strong>
        </p>
        <button type="button" onClick={onSignOut}>
          Sair
        </button>
      </header>
      <UploadPanel api={api} onSubmitted={refresh} />
      {failure !== null && (
        <p className="failure" role="alert">
          {failure}
        </p>
      )}
      <VideoList api={api} videos={videos} />
    </main>
  );
}

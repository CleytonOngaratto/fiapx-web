import { useMemo } from 'react';
import { VideoApi } from './api/client';
import { UploadPanel } from './components/UploadPanel';
import { VideoList } from './components/VideoList';
import { useVideos } from './hooks/useVideos';

interface Props {
  baseUrl: string;
  ownerId: string;
  pollIntervalMs?: number;
}

export function App({ baseUrl, ownerId, pollIntervalMs = 2000 }: Props) {
  const api = useMemo(() => new VideoApi(baseUrl, ownerId), [baseUrl, ownerId]);
  const { videos, failure, refresh } = useVideos(api, pollIntervalMs);

  return (
    <main>
      <header>
        <h1>FIAP X</h1>
        <p>
          Envie um vídeo e baixe o pacote de quadros. Usuário: <strong>{ownerId}</strong>
        </p>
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

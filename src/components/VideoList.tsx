import { useState } from 'react';
import { ApiFailure, type VideoApi } from '../api/client';
import type { Video } from '../api/types';
import { StatusBadge } from './StatusBadge';

interface Props {
  api: VideoApi;
  videos: Video[];
}

export function VideoList({ api, videos }: Props) {
  const [failure, setFailure] = useState<string | null>(null);

  async function download(video: Video) {
    setFailure(null);
    try {
      const ticket = await api.requestDownload(video.videoId);
      window.open(ticket.downloadUrl, '_blank', 'noopener');
    } catch (error) {
      setFailure(error instanceof ApiFailure ? error.message : 'falha ao pedir o download');
    }
  }

  if (videos.length === 0) {
    return (
      <section className="panel">
        <h2>Meus vídeos</h2>
        <p>Nenhum vídeo enviado ainda.</p>
      </section>
    );
  }

  return (
    <section className="panel">
      <h2>Meus vídeos</h2>
      {failure !== null && (
        <p className="failure" role="alert">
          {failure}
        </p>
      )}
      <table>
        <thead>
          <tr>
            <th>Arquivo</th>
            <th>Situação</th>
            <th>Quadros</th>
            <th>Pacote</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {videos.map((video) => (
            <tr key={video.videoId}>
              <td>{video.filename}</td>
              <td>
                <StatusBadge status={video.status} />
                {video.errorCode !== null && <small> {video.errorCode}</small>}
              </td>
              <td>{video.frameCount ?? '—'}</td>
              <td>{formatSize(video.zipSizeBytes)}</td>
              <td>
                {video.status === 'COMPLETED' && (
                  <button type="button" onClick={() => download(video)}>
                    Baixar zip
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function formatSize(bytes: number | null): string {
  if (bytes === null) {
    return '—';
  }
  const megabytes = bytes / (1024 * 1024);
  return megabytes >= 1 ? `${megabytes.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

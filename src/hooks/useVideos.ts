import { useCallback, useEffect, useState } from 'react';
import { ApiFailure, type VideoApi } from '../api/client';
import type { Video } from '../api/types';

export function useVideos(api: VideoApi, pollIntervalMs: number) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [failure, setFailure] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setVideos(await api.listVideos());
      setFailure(null);
    } catch (error) {
      setFailure(error instanceof ApiFailure ? error.message : 'falha ao listar os vídeos');
    }
  }, [api]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), pollIntervalMs);
    return () => clearInterval(timer);
  }, [refresh, pollIntervalMs]);

  return { videos, failure, refresh };
}

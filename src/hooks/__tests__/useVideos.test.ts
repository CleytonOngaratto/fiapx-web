import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useVideos } from '../useVideos';
import { ApiFailure, VideoApi } from '../../api/client';
import { A_TOKEN, aVideo } from '../../test/fakes';

function apiWith(listVideos: VideoApi['listVideos']): VideoApi {
  return Object.assign(new VideoApi('http://api.local', A_TOKEN), { listVideos });
}

describe('useVideos', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lists once on mount and again on every tick', async () => {
    const listVideos = vi.fn().mockResolvedValue([aVideo()]);
    const { result } = renderHook(() => useVideos(apiWith(listVideos), 1000));

    await waitFor(() => expect(result.current.videos).toHaveLength(1));

    await vi.advanceTimersByTimeAsync(2500);
    expect(listVideos.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it('stops polling when the component goes away', async () => {
    const listVideos = vi.fn().mockResolvedValue([]);
    const { unmount } = renderHook(() => useVideos(apiWith(listVideos), 1000));

    await waitFor(() => expect(listVideos).toHaveBeenCalled());
    unmount();
    const afterUnmount = listVideos.mock.calls.length;
    await vi.advanceTimersByTimeAsync(3000);

    expect(listVideos.mock.calls.length).toBe(afterUnmount);
  });

  it('keeps the last list and reports the failure when the api goes down', async () => {
    const listVideos = vi
      .fn()
      .mockResolvedValueOnce([aVideo()])
      .mockRejectedValue(new ApiFailure(503, 'unavailable', 'a API respondeu 503'));
    const { result } = renderHook(() => useVideos(apiWith(listVideos), 1000));

    await waitFor(() => expect(result.current.videos).toHaveLength(1));
    await vi.advanceTimersByTimeAsync(1200);

    await waitFor(() => expect(result.current.failure).toBe('a API respondeu 503'));
    expect(result.current.videos).toHaveLength(1);
  });
});

describe('useVideos with a failure that did not come from the api', () => {
  it('still reports something readable', async () => {
    const listVideos = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const { result } = renderHook(() => useVideos(apiWith(listVideos), 60_000));

    await waitFor(() => expect(result.current.failure).toBe('falha ao listar os vídeos'));
  });
});

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VideoList, formatSize } from '../VideoList';
import { VideoApi } from '../../api/client';
import { A_TOKEN, aVideo } from '../../test/fakes';

function apiWith(overrides: Partial<VideoApi>): VideoApi {
  return Object.assign(new VideoApi('http://api.local', A_TOKEN), overrides);
}

describe('VideoList', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('says so when the owner has no videos', () => {
    render(<VideoList api={apiWith({})} videos={[]} />);
    expect(screen.getByText('Nenhum vídeo enviado ainda.')).toBeTruthy();
  });

  it('offers the download only for a concluded video', () => {
    render(
      <VideoList
        api={apiWith({})}
        videos={[
          aVideo({ videoId: 'a', status: 'QUEUED', filename: 'na-fila.mp4' }),
          aVideo({
            videoId: 'b',
            status: 'COMPLETED',
            filename: 'pronto.mp4',
            frameCount: 25,
            zipSizeBytes: 7_340_032,
            zipKey: 'zips/rm368677/b/frames.zip',
          }),
        ]}
      />,
    );

    expect(screen.getAllByRole('button', { name: 'Baixar zip' })).toHaveLength(1);
    expect(screen.getByText('7.0 MB')).toBeTruthy();
    expect(screen.getByText('25')).toBeTruthy();
  });

  it('shows the error code of a failed video', () => {
    render(
      <VideoList api={apiWith({})} videos={[aVideo({ status: 'FAILED', errorCode: 'NOT_A_VIDEO' })]} />,
    );
    expect(screen.getByText('NOT_A_VIDEO')).toBeTruthy();
  });

  it('opens the signed url the api hands back', async () => {
    const open = vi.fn();
    vi.stubGlobal('open', open);
    const requestDownload = vi.fn().mockResolvedValue({
      downloadUrl: 'http://s3.local/zip',
      expiresInSeconds: 300,
    });

    render(
      <VideoList
        api={apiWith({ requestDownload })}
        videos={[aVideo({ status: 'COMPLETED', zipKey: 'zips/a.zip' })]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Baixar zip' }));

    expect(requestDownload).toHaveBeenCalledWith('7f1b2c3d-4e5f-6071-8293-a4b5c6d7e8f9');
    expect(open).toHaveBeenCalledWith('http://s3.local/zip', '_blank', 'noopener');
  });

  it('reports the failure instead of opening a tab when the zip is gone', async () => {
    const requestDownload = vi.fn().mockRejectedValue(
      Object.assign(new Error('o zip do video nao esta mais disponivel'), { status: 410 }),
    );

    render(
      <VideoList
        api={apiWith({ requestDownload })}
        videos={[aVideo({ status: 'COMPLETED', zipKey: 'zips/a.zip' })]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Baixar zip' }));

    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});

describe('formatSize', () => {
  it('writes a dash when there is no size yet', () => {
    expect(formatSize(null)).toBe('—');
  });

  it('switches from kilobytes to megabytes at one megabyte', () => {
    expect(formatSize(512)).toBe('1 KB');
    expect(formatSize(400 * 1024)).toBe('400 KB');
    expect(formatSize(1024 * 1024)).toBe('1.0 MB');
    expect(formatSize(78_800_000)).toBe('75.1 MB');
  });
});

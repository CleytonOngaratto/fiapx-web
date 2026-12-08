import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { UploadPanel } from '../UploadPanel';
import { ApiFailure, VideoApi } from '../../api/client';
import { A_TOKEN, aFile, aVideo } from '../../test/fakes';

function apiWith(overrides: Partial<VideoApi>): VideoApi {
  return Object.assign(new VideoApi('http://api.local', A_TOKEN), overrides);
}

const ticket = {
  videoId: 'v1',
  objectKey: 'videos/rm368677/v1/source.mp4',
  uploadUrl: 'http://s3.local/signed',
  expiresInSeconds: 900,
};

describe('UploadPanel', () => {
  it('keeps the button disabled until a file is chosen', () => {
    render(<UploadPanel api={apiWith({})} onSubmitted={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Enviar vídeo' }).hasAttribute('disabled')).toBe(true);
  });

  it('walks the three steps in order and only then tells the list to refresh', async () => {
    const calls: string[] = [];
    const onSubmitted = vi.fn();
    const api = apiWith({
      requestUpload: vi.fn(async () => {
        calls.push('request');
        return ticket;
      }),
      uploadBytes: vi.fn(async () => {
        calls.push('put');
      }),
      completeUpload: vi.fn(async () => {
        calls.push('complete');
        return aVideo({ status: 'RECEIVED' });
      }),
    });

    render(<UploadPanel api={api} onSubmitted={onSubmitted} />);
    await userEvent.upload(screen.getByLabelText('Arquivo'), aFile());
    await userEvent.click(screen.getByRole('button', { name: 'Enviar vídeo' }));

    await waitFor(() => expect(onSubmitted).toHaveBeenCalledOnce());
    expect(calls).toEqual(['request', 'put', 'complete']);
  });

  // O accept do input e a validacao da API sao dois portoes diferentes: o navegador barra
  // pelo MIME type, e a API pela extensao que o worker sabe processar.
  it('keeps a file that is not a video out of the form', async () => {
    const requestUpload = vi.fn();

    render(<UploadPanel api={apiWith({ requestUpload })} onSubmitted={vi.fn()} />);
    await userEvent.upload(
      screen.getByLabelText('Arquivo'),
      aFile('documento.pdf', 'application/pdf'),
    );

    expect(screen.getByRole('button', { name: 'Enviar vídeo' }).hasAttribute('disabled')).toBe(true);
    expect(requestUpload).not.toHaveBeenCalled();
  });

  it('shows the message of the api when the api refuses the extension', async () => {
    const api = apiWith({
      requestUpload: vi.fn().mockRejectedValue(
        new ApiFailure(400, 'invalid_request', 'formato nao suportado: m4v'),
      ),
    });
    const onSubmitted = vi.fn();

    render(<UploadPanel api={api} onSubmitted={onSubmitted} />);
    await userEvent.upload(screen.getByLabelText('Arquivo'), aFile('palestra.m4v', 'video/x-m4v'));
    await userEvent.click(screen.getByRole('button', { name: 'Enviar vídeo' }));

    expect((await screen.findByRole('alert')).textContent).toBe('formato nao suportado: m4v');
    expect(onSubmitted).not.toHaveBeenCalled();
  });

  it('does not confirm the upload when the bytes never reached the storage', async () => {
    const completeUpload = vi.fn();
    const api = apiWith({
      requestUpload: vi.fn().mockResolvedValue(ticket),
      uploadBytes: vi.fn().mockRejectedValue(
        new ApiFailure(403, 'upload_failed', 'o storage recusou o PUT'),
      ),
      completeUpload,
    });

    render(<UploadPanel api={api} onSubmitted={vi.fn()} />);
    await userEvent.upload(screen.getByLabelText('Arquivo'), aFile());
    await userEvent.click(screen.getByRole('button', { name: 'Enviar vídeo' }));

    expect((await screen.findByRole('alert')).textContent).toBe('o storage recusou o PUT');
    expect(completeUpload).not.toHaveBeenCalled();
  });
});

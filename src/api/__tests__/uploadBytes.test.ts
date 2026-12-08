import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiFailure, VideoApi } from '../client';
import { A_TOKEN, aFile } from '../../test/fakes';
import type { UploadTicket } from '../types';

interface FakeXhr {
  method: string;
  url: string;
  headers: Record<string, string>;
  status: number;
  sent: unknown;
  upload: { onprogress?: (event: { loaded: number; total: number }) => void };
  onload?: () => void;
  onerror?: () => void;
}

const ticket: UploadTicket = {
  videoId: 'v1',
  objectKey: 'videos/rm368677/v1/source.mp4',
  uploadUrl: 'http://s3.local/signed',
  expiresInSeconds: 900,
};

describe('uploadBytes', () => {
  let instance: FakeXhr;

  beforeEach(() => {
    vi.stubGlobal(
      'XMLHttpRequest',
      class {
        headers: Record<string, string> = {};
        status = 200;
        method = '';
        url = '';
        sent: unknown = null;
        upload: FakeXhr['upload'] = {};
        onload?: () => void;
        onerror?: () => void;

        constructor() {
          instance = this as unknown as FakeXhr;
        }

        open(method: string, url: string) {
          this.method = method;
          this.url = url;
        }

        setRequestHeader(name: string, value: string) {
          this.headers[name] = value;
        }

        send(body: unknown) {
          this.sent = body;
        }
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const api = new VideoApi('http://api.local', A_TOKEN);

  it('puts the bytes straight at the signed url with the signed content type', async () => {
    const file = aFile();
    const done = api.uploadBytes(ticket, file);

    expect(instance.method).toBe('PUT');
    expect(instance.url).toBe('http://s3.local/signed');
    expect(instance.headers['Content-Type']).toBe('video/mp4');
    expect(instance.sent).toBe(file);
    // Header a mais na URL assinada = 403 SignatureDoesNotMatch no S3 real. Este e o unico
    // pedido da SPA que NAO pode levar Authorization, e a assercao existe para que ninguem o
    // acrescente "por consistencia".
    expect(instance.headers.Authorization).toBeUndefined();

    instance.onload?.();
    await expect(done).resolves.toBeUndefined();
  });

  it('reports progress in bytes as the browser sends them', async () => {
    const seen: Array<[number, number]> = [];
    const done = api.uploadBytes(ticket, aFile(), (sent, total) => seen.push([sent, total]));

    instance.upload.onprogress?.({ loaded: 8, total: 16 });
    instance.upload.onprogress?.({ loaded: 16, total: 16 });
    instance.onload?.();
    await done;

    expect(seen).toEqual([
      [8, 16],
      [16, 16],
    ]);
  });

  it('fails when the storage refuses the put', async () => {
    const done = api.uploadBytes(ticket, aFile());
    instance.status = 403;
    instance.onload?.();

    const failure = (await done.catch((error: unknown) => error)) as ApiFailure;
    expect(failure.status).toBe(403);
    expect(failure.code).toBe('upload_failed');
  });

  it('fails when the browser cannot reach the storage at all', async () => {
    const done = api.uploadBytes(ticket, aFile());
    instance.onerror?.();

    const failure = (await done.catch((error: unknown) => error)) as ApiFailure;
    expect(failure.status).toBe(0);
    expect(failure.message).toContain('nao conseguiu enviar');
  });
});

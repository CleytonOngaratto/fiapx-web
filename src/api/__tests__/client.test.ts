import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiFailure, VideoApi, contentTypeOf } from '../client';
import { A_TOKEN, aFile, aVideo, jsonResponse } from '../../test/fakes';

describe('VideoApi', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const api = new VideoApi('http://api.local', A_TOKEN);

  it('carries the bearer token and sends only metadata', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ videoId: 'v1', objectKey: 'k', uploadUrl: 'http://s3/signed', expiresInSeconds: 900 }),
    );

    const ticket = await api.requestUpload(aFile());

    expect(ticket.uploadUrl).toBe('http://s3/signed');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://api.local/videos');
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${A_TOKEN}`);
    expect(JSON.parse(init.body as string)).toEqual({
      filename: 'palestra.mp4',
      contentType: 'video/mp4',
    });
  });

  it('asks the API to confirm the upload of one video', async () => {
    fetchMock.mockResolvedValue(jsonResponse(aVideo({ status: 'RECEIVED' })));

    const video = await api.completeUpload('v1');

    expect(video.status).toBe('RECEIVED');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://api.local/videos/v1/complete');
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).method).toBe('POST');
  });

  it('lists the videos of the owner', async () => {
    fetchMock.mockResolvedValue(jsonResponse([aVideo()]));

    expect(await api.listVideos()).toHaveLength(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://api.local/videos');
  });

  it('asks for a download ticket', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ downloadUrl: 'http://s3/zip', expiresInSeconds: 300 }));

    expect((await api.requestDownload('v1')).downloadUrl).toBe('http://s3/zip');
  });

  it('turns the error body of the API into a failure that carries its code', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: 'zip_gone', message: 'o zip do video v1 nao esta mais disponivel' }, 410),
    );

    const failure = await api.requestDownload('v1').catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiFailure);
    expect((failure as ApiFailure).status).toBe(410);
    expect((failure as ApiFailure).code).toBe('zip_gone');
    expect((failure as ApiFailure).message).toContain('nao esta mais disponivel');
  });

  it('survives an error body that is not json', async () => {
    fetchMock.mockResolvedValue(new Response('<html>502</html>', { status: 502 }));

    const failure = (await api.listVideos().catch((error: unknown) => error)) as ApiFailure;

    expect(failure.code).toBe('unknown_error');
    expect(failure.message).toBe('a API respondeu 502');
  });
});

describe('contentTypeOf', () => {
  it('keeps the type the browser detected', () => {
    expect(contentTypeOf(aFile('a.mp4', 'video/mp4'))).toBe('video/mp4');
  });

  // Sem isto o PUT sai com Content-Type vazio e a assinatura, que inclui o cabecalho,
  // deixa de casar: o S3 real devolve 403 SignatureDoesNotMatch.
  it('falls back to a concrete type when the browser detected none', () => {
    expect(contentTypeOf(aFile('a.mkv', ''))).toBe('application/octet-stream');
  });
});

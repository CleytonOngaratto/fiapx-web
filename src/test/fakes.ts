import type { Video, VideoStatus } from '../api/types';

export function aVideo(overrides: Partial<Video> = {}): Video {
  return {
    videoId: '7f1b2c3d-4e5f-6071-8293-a4b5c6d7e8f9',
    filename: 'palestra.mp4',
    status: 'QUEUED' as VideoStatus,
    zipKey: null,
    frameCount: null,
    zipSizeBytes: null,
    zipExpiresAt: null,
    framesDone: null,
    framesTotal: null,
    errorCode: null,
    errorMessage: null,
    attempts: 0,
    createdAt: '2026-12-03T12:00:00Z',
    updatedAt: '2026-12-03T12:00:00Z',
    ...overrides,
  };
}

export function aFile(name = 'palestra.mp4', type = 'video/mp4'): File {
  return new File([new Uint8Array(16)], name, { type });
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// Token de aparencia plausivel, nao assinado: a SPA nunca o verifica — quem verifica e a API.
export const A_TOKEN = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJybTM2ODY3NyJ9.assinatura-de-mentira';

export function aSession(username = 'rm368677') {
  return { username, token: A_TOKEN };
}

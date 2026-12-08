import type { DownloadTicket, UploadTicket, Video } from './types';

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface UploadProgress {
  (sentBytes: number, totalBytes: number): void;
}

export async function readJson<T>(response: Response): Promise<T> {
  if (response.ok) {
    return (await response.json()) as T;
  }
  const body = await response.text();
  throw new ApiFailure(response.status, codeOf(body), messageOf(body, response.status));
}

export class VideoApi {
  constructor(
    private readonly baseUrl: string,
    private readonly token: string,
  ) {}

  async requestUpload(file: File): Promise<UploadTicket> {
    return readJson<UploadTicket>(
      await fetch(`${this.baseUrl}/videos`, {
        method: 'POST',
        headers: this.headers({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ filename: file.name, contentType: contentTypeOf(file) }),
      }),
    );
  }

  // O Content-Type tem de ser IDENTICO ao que foi assinado: ele entra na assinatura, e o S3
  // real devolve 403 SignatureDoesNotMatch se o navegador mandar outro. Por isso quem decide
  // e contentTypeOf, nos dois lugares, e nao o browser no PUT.
  //
  // E este e o UNICO metodo sem Authorization, de proposito: o PUT vai para a URL assinada, no
  // storage, e um header a mais quebra a assinatura — 403 SignatureDoesNotMatch outra vez.
  uploadBytes(ticket: UploadTicket, file: File, onProgress?: UploadProgress): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open('PUT', ticket.uploadUrl, true);
      request.setRequestHeader('Content-Type', contentTypeOf(file));
      request.upload.onprogress = (event) => onProgress?.(event.loaded, event.total);
      request.onload = () =>
        request.status >= 200 && request.status < 300
          ? resolve()
          : reject(new ApiFailure(request.status, 'upload_failed', 'o storage recusou o PUT'));
      request.onerror = () =>
        reject(new ApiFailure(0, 'upload_failed', 'o navegador nao conseguiu enviar os bytes'));
      request.send(file);
    });
  }

  async completeUpload(videoId: string): Promise<Video> {
    return readJson<Video>(
      await fetch(`${this.baseUrl}/videos/${videoId}/complete`, {
        method: 'POST',
        headers: this.headers(),
      }),
    );
  }

  async listVideos(): Promise<Video[]> {
    return readJson<Video[]>(
      await fetch(`${this.baseUrl}/videos`, { headers: this.headers() }),
    );
  }

  async requestDownload(videoId: string): Promise<DownloadTicket> {
    return readJson<DownloadTicket>(
      await fetch(`${this.baseUrl}/videos/${videoId}/download`, { headers: this.headers() }),
    );
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return { Authorization: `Bearer ${this.token}`, ...extra };
  }
}

export function contentTypeOf(file: File): string {
  return file.type === '' ? 'application/octet-stream' : file.type;
}

function codeOf(body: string): string {
  try {
    return (JSON.parse(body) as { error?: string }).error ?? 'unknown_error';
  } catch {
    return 'unknown_error';
  }
}

function messageOf(body: string, status: number): string {
  try {
    return (JSON.parse(body) as { message?: string }).message ?? `a API respondeu ${status}`;
  } catch {
    return `a API respondeu ${status}`;
  }
}

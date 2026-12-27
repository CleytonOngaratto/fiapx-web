export const VIDEO_STATUSES = [
  'AWAITING_UPLOAD',
  'RECEIVED',
  'QUEUED',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
] as const;

export type VideoStatus = (typeof VIDEO_STATUSES)[number];

export interface UploadTicket {
  videoId: string;
  objectKey: string;
  uploadUrl: string;
  expiresInSeconds: number;
}

export interface Video {
  videoId: string;
  filename: string;
  status: VideoStatus;
  zipKey: string | null;
  frameCount: number | null;
  zipSizeBytes: number | null;
  zipExpiresAt: string | null;
  framesDone: number | null;
  framesTotal: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  attempts: number;
  createdAt: string;
  updatedAt: string;
}

export interface DownloadTicket {
  downloadUrl: string;
  expiresInSeconds: number;
}

export interface ApiError {
  error: string;
  message: string;
}

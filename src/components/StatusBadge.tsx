import type { VideoStatus } from '../api/types';

const LABELS: Record<VideoStatus, string> = {
  AWAITING_UPLOAD: 'aguardando upload',
  RECEIVED: 'recebido',
  QUEUED: 'na fila',
  PROCESSING: 'processando',
  COMPLETED: 'concluído',
  FAILED: 'falhou',
};

export function StatusBadge({ status }: { status: VideoStatus }) {
  return (
    <span className={`badge badge-${status.toLowerCase()}`} data-testid="status-badge">
      {LABELS[status]}
    </span>
  );
}

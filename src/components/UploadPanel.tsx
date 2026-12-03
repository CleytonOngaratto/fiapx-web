import { useRef, useState } from 'react';
import { ApiFailure, type VideoApi } from '../api/client';

interface Props {
  api: VideoApi;
  onSubmitted: () => void;
}

type Phase = 'idle' | 'asking' | 'sending' | 'confirming';

const PHASE_LABELS: Record<Phase, string> = {
  idle: 'Enviar vídeo',
  asking: 'Pedindo autorização…',
  sending: 'Enviando…',
  confirming: 'Confirmando…',
};

export function UploadPanel({ api, onSubmitted }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [percent, setPercent] = useState(0);
  const [failure, setFailure] = useState<string | null>(null);

  const busy = phase !== 'idle';

  async function submit() {
    if (!file) {
      return;
    }
    setFailure(null);
    setPercent(0);
    try {
      setPhase('asking');
      const ticket = await api.requestUpload(file);
      setPhase('sending');
      await api.uploadBytes(ticket, file, (sent, total) =>
        setPercent(total === 0 ? 0 : Math.round((sent / total) * 100)),
      );
      setPhase('confirming');
      await api.completeUpload(ticket.videoId);
      setFile(null);
      if (input.current) {
        input.current.value = '';
      }
      onSubmitted();
    } catch (error) {
      setFailure(error instanceof ApiFailure ? error.message : 'falha inesperada no envio');
    } finally {
      setPhase('idle');
    }
  }

  return (
    <section className="panel">
      <h2>Novo vídeo</h2>
      <label htmlFor="video-file">Arquivo</label>
      <input
        id="video-file"
        ref={input}
        type="file"
        accept="video/*"
        disabled={busy}
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
      />
      <button type="button" onClick={submit} disabled={busy || file === null}>
        {PHASE_LABELS[phase]}
      </button>
      {phase === 'sending' && (
        <progress value={percent} max={100} data-testid="upload-progress">
          {percent}%
        </progress>
      )}
      {failure !== null && (
        <p className="failure" role="alert">
          {failure}
        </p>
      )}
    </section>
  );
}

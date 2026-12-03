import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusBadge } from '../StatusBadge';
import { VIDEO_STATUSES } from '../../api/types';

describe('StatusBadge', () => {
  it('writes every status in plain portuguese', () => {
    const labels = VIDEO_STATUSES.map((status) => {
      const { unmount } = render(<StatusBadge status={status} />);
      const label = screen.getByTestId('status-badge').textContent;
      unmount();
      return label;
    });

    expect(labels).toEqual([
      'aguardando upload',
      'recebido',
      'na fila',
      'processando',
      'concluído',
      'falhou',
    ]);
  });

  it('carries the status in the class so the colour follows it', () => {
    render(<StatusBadge status="FAILED" />);
    expect(screen.getByTestId('status-badge').className).toContain('badge-failed');
  });
});

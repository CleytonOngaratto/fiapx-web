import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { aVideo, jsonResponse } from '../test/fakes';

describe('App', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('names the owner and lists what the api returned', async () => {
    fetchMock.mockResolvedValue(jsonResponse([aVideo({ filename: 'palestra.mp4' })]));

    render(<App baseUrl="http://api.local" ownerId="rm368677" pollIntervalMs={60_000} />);

    expect(screen.getByRole('heading', { name: 'FIAP X' })).toBeTruthy();
    expect(screen.getByText('rm368677')).toBeTruthy();
    expect(await screen.findByText('palestra.mp4')).toBeTruthy();
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://api.local/videos');
  });

  it('reports that the api is down instead of showing an empty list as if it were true', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'unavailable', message: 'banco fora' }, 503));

    render(<App baseUrl="http://api.local" ownerId="rm368677" pollIntervalMs={60_000} />);

    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('banco fora'));
  });
});

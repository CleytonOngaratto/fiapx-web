import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { A_TOKEN, aSession, aVideo, jsonResponse } from '../test/fakes';

describe('App', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('asks who you are before touching the api', () => {
    render(<App baseUrl="http://api.local" pollIntervalMs={60_000} />);

    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Novo vídeo' })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('logs in, names the owner and lists what the api returned', async () => {
    fetchMock.mockImplementation((url: string) =>
      url.endsWith('/auth/login')
        ? Promise.resolve(
            jsonResponse({ accessToken: A_TOKEN, tokenType: 'Bearer', expiresInSeconds: 3600 }),
          )
        : Promise.resolve(jsonResponse([aVideo({ filename: 'palestra.mp4' })])),
    );

    render(<App baseUrl="http://api.local" pollIntervalMs={60_000} />);
    await userEvent.type(screen.getByLabelText('Usuário'), 'rm368677');
    await userEvent.type(screen.getByLabelText('Senha'), 'segredo123');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('rm368677')).toBeTruthy();
    expect(await screen.findByText('palestra.mp4')).toBeTruthy();

    const listed = fetchMock.mock.calls.find(([url]) => url === 'http://api.local/videos');
    expect((listed?.[1] as RequestInit | undefined)?.headers).toMatchObject({
      Authorization: `Bearer ${A_TOKEN}`,
    });
  });

  it('skips the login screen when the session is still in sessionStorage', async () => {
    sessionStorage.setItem('fiapx.session', JSON.stringify(aSession()));
    fetchMock.mockResolvedValue(jsonResponse([aVideo({ filename: 'palestra.mp4' })]));

    render(<App baseUrl="http://api.local" pollIntervalMs={60_000} />);

    expect(screen.getByText('rm368677')).toBeTruthy();
    expect(await screen.findByText('palestra.mp4')).toBeTruthy();
  });

  it('forgets the session when you sign out', async () => {
    sessionStorage.setItem('fiapx.session', JSON.stringify(aSession()));
    fetchMock.mockResolvedValue(jsonResponse([]));

    render(<App baseUrl="http://api.local" pollIntervalMs={60_000} />);
    await userEvent.click(screen.getByRole('button', { name: 'Sair' }));

    expect(sessionStorage.getItem('fiapx.session')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeTruthy();
  });

  it('reports that the api is down instead of showing an empty list as if it were true', async () => {
    sessionStorage.setItem('fiapx.session', JSON.stringify(aSession()));
    fetchMock.mockResolvedValue(jsonResponse({ error: 'unavailable', message: 'banco fora' }, 503));

    render(<App baseUrl="http://api.local" pollIntervalMs={60_000} />);

    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('banco fora'));
  });
});

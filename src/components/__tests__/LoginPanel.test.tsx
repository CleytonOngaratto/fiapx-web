import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthApi } from '../../api/auth';
import { LoginPanel } from '../LoginPanel';
import { A_TOKEN, jsonResponse } from '../../test/fakes';

describe('LoginPanel', () => {
  const fetchMock = vi.fn();
  const auth = new AuthApi('http://api.local');

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function tokenIssued() {
    return jsonResponse({ accessToken: A_TOKEN, tokenType: 'Bearer', expiresInSeconds: 3600 });
  }

  it('hands back the session the api issued', async () => {
    fetchMock.mockResolvedValue(tokenIssued());
    const signedIn = vi.fn();

    render(<LoginPanel auth={auth} onSignedIn={signedIn} />);
    await userEvent.type(screen.getByLabelText('Usuário'), 'rm368677');
    await userEvent.type(screen.getByLabelText('Senha'), 'segredo123');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(signedIn).toHaveBeenCalledWith({ username: 'rm368677', token: A_TOKEN });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://api.local/auth/login');
    expect(JSON.parse(init.body as string)).toEqual({
      username: 'rm368677',
      password: 'segredo123',
    });
  });

  it('registers first and only then logs in, when you say you have no account', async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith('/auth/register')
          ? jsonResponse({ id: 'u1', username: 'rm368677', email: 'a@fiap.com.br' }, 201)
          : tokenIssued(),
      ),
    );
    const signedIn = vi.fn();

    render(<LoginPanel auth={auth} onSignedIn={signedIn} />);
    await userEvent.click(screen.getByRole('button', { name: 'Não tenho conta' }));
    await userEvent.type(screen.getByLabelText('Usuário'), 'rm368677');
    await userEvent.type(screen.getByLabelText('E-mail'), 'a@fiap.com.br');
    await userEvent.type(screen.getByLabelText('Senha'), 'segredo123');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'http://api.local/auth/register',
      'http://api.local/auth/login',
    ]);
    expect(signedIn).toHaveBeenCalledWith({ username: 'rm368677', token: A_TOKEN });
  });

  it('shows what the api said and keeps you on the screen when the password is wrong', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: 'unauthorized', message: 'usuario ou senha invalidos' }, 401),
    );
    const signedIn = vi.fn();

    render(<LoginPanel auth={auth} onSignedIn={signedIn} />);
    await userEvent.type(screen.getByLabelText('Usuário'), 'rm368677');
    await userEvent.type(screen.getByLabelText('Senha'), 'errada12');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.getByRole('alert').textContent).toBe('usuario ou senha invalidos');
    expect(signedIn).not.toHaveBeenCalled();
  });

  it('does not let you submit an empty form', () => {
    render(<LoginPanel auth={auth} onSignedIn={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Entrar' }).hasAttribute('disabled')).toBe(true);
  });
});

import { http, HttpResponse } from 'msw';
import { API } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { setToken } from '@/auth/token';
import { api, unwrap } from './client';
import { ApiError } from './problem';

describe('api client', () => {
  it('returns data on success and sends the bearer token', async () => {
    setToken('dev.advocate');
    const me = await unwrap(api.GET('/me'));
    expect(me.role).toBe('advocate');
  });

  it('throws ApiError carrying the problem+json', async () => {
    const error = await unwrap(api.GET('/me')).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).type).toBe('auth.unauthorized');
  });

  it('synthesises a problem for non-problem error bodies', async () => {
    server.use(http.get(`${API}/me`, () => new HttpResponse('<html>boom</html>', { status: 502 })));
    const error = (await unwrap(api.GET('/me')).catch((e: unknown) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
    expect(error.type).toBe('http.error');
  });
});

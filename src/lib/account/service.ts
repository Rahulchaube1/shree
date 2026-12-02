import 'server-only';
import { cookies } from 'next/headers';

export const accountOrigin = 'https://auth.everestqai.com';
export const canonical = 'https://qknow.everestqai.com';
export const alias = 'https://everestq-qknow.vercel.app';
export const tokenCookie = '__Host-eq_qknow';
export const flowCookie = '__Host-eq_qknow_flow';
export const cookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax' as const,
  path: '/',
};
export function clientOrigin(request: Request) {
  const url = new URL(request.url);
  // Next's local production server can use an internal host behind a reverse proxy.
  const host = request.headers.get('host')?.split(':')[0];
  if (host === new URL(alias).hostname) return alias;
  if (
    !process.env.VERCEL &&
    process.env.QKNOW_TEST_LOOPBACK === '1' &&
    ['localhost', '127.0.0.1'].includes(url.hostname)
  )
    return 'http://localhost:3000';
  return canonical;
}
export function destination(path: string | null | undefined) {
  if (
    !path ||
    !path.startsWith('/') ||
    path.startsWith('//') ||
    /[\\\r\n]/.test(path)
  )
    return '/';
  const url = new URL(path, canonical);
  return url.origin === canonical &&
    !/^\/(?:api|login)(?:\/|$)/.test(url.pathname)
    ? url.pathname + url.search
    : '/';
}
function accountAPI() {
  if (!process.env.VERCEL && process.env.QKNOW_TEST_LOOPBACK === '1')
    return 'http://127.0.0.1:16741';
  return accountOrigin;
}
export function service(action: string, token?: string, body?: unknown) {
  return fetch(accountAPI() + '/api/qknow/' + action, {
    method: 'POST',
    cache: 'no-store',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(body ?? {}),
    signal: AbortSignal.timeout(20000),
  });
}
export async function workspaceStore() {
  const token = (await cookies()).get(tokenCookie)?.value;
  if (!token) throw new Error('Sign in to Qknow.');
  async function record<T>(
    op: string,
    kind: string,
    fields: Record<string, unknown> = {},
  ) {
    const r = await service('records', token, { op, kind, ...fields });
    if (!r.ok)
      throw new Error(
        'Qknow could not access this workspace (' + r.status + ').',
      );
    return (await r.json()) as T;
  }
  return {
    list: <T = Record<string, any>>(kind: string, parent?: string) =>
      record<T[]>('list', kind, { parent }),
    get: <T = Record<string, any>>(kind: string, id: string) =>
      record<T | null>('get', kind, { id }),
    create: (kind: string, id: string, data: object, parent?: string) =>
      record('create', kind, { id, data, parent }),
    patch: <T = Record<string, any>>(kind: string, id: string, data: object) =>
      record<T | null>('patch', kind, { id, data }),
    remove: (kind: string, id: string) => record('remove', kind, { id }),
    stream: (id: string) =>
      record<Record<string, any> | null>('stream', 'messages', { id }),
    rewind: (parent: string, after: number) =>
      record('rewind', 'messages', { parent, after }),
  };
}

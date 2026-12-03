import { NextRequest, NextResponse } from 'next/server';
import {
  clientOrigin,
  destination,
  service,
  tokenCookie,
} from '@/lib/account/service';

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|brand/|weather-ico/|favicon.ico|manifest.webmanifest|icon.png|apple-icon.png|screenshots/).*)',
  ],
};
export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const out = new Headers(req.headers);
  out.delete('x-qknow-account');
  out.delete('x-qknow-name');
  if (
    path === '/login' ||
    /^\/api\/account\/(start|callback|logout)$/.test(path)
  )
    return NextResponse.next({ request: { headers: out } });
  const headers = { 'Cache-Control': 'private, no-store' };
  const isAPI = path.startsWith('/api/');
  if (
    !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
    req.headers.has('origin') &&
    req.headers.get('origin') !== clientOrigin(req)
  )
    return NextResponse.json(
      { message: 'Invalid request origin.' },
      { status: 403, headers },
    );
  const token = req.cookies.get(tokenCookie)?.value;
  try {
    if (token && /^[\w-]{43}$/.test(token)) {
      const usesModel =
        (req.method === 'POST' &&
          /^\/api\/(chat(?:\/source-check)?|search|studio|pages|images|videos|suggestions)$/.test(
            path,
          )) ||
        (req.method === 'PATCH' && path === '/api/tasks');
      const session = await service(usesModel ? 'usage' : 'session', token);
      if (session.status === 429)
        return NextResponse.json(
          { message: 'Please wait a minute before starting another request.' },
          { status: 429, headers },
        );
      if (session.ok) {
        const user = await session.json();
        out.set('x-qknow-account', user.account);
        out.set('x-qknow-name', encodeURIComponent(user.name));
        const response = NextResponse.next({ request: { headers: out } });
        response.headers.set('Cache-Control', headers['Cache-Control']);
        return response;
      }
      if (session.status !== 401)
        throw new Error('Account service unavailable');
    }
  } catch {
    return NextResponse.json(
      {
        message:
          'The EverestQ account service is temporarily unavailable. Please retry.',
      },
      { status: 503, headers },
    );
  }
  if (isAPI || (req.method !== 'GET' && req.method !== 'HEAD'))
    return NextResponse.json(
      { message: 'Sign in to Qknow.' },
      { status: 401, headers },
    );
  const login = new URL('/login', clientOrigin(req));
  const next = destination(path + req.nextUrl.search);
  if (next !== '/') login.searchParams.set('next', next);
  return NextResponse.redirect(login, { headers });
}

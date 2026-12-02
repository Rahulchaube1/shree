import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  accountOrigin,
  alias,
  clientOrigin,
  cookieOptions,
  destination,
  flowCookie,
  service,
  tokenCookie,
} from '@/lib/account/service';

export const dynamic = 'force-dynamic';
const fresh = () => randomBytes(32).toString('base64url');
const headers = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
};
type Context = { params: Promise<{ action: string }> };
export async function GET(req: NextRequest, { params }: Context) {
  const { action } = await params,
    origin = clientOrigin(req);
  if (action === 'start') {
    const state = fresh(),
      verifier = fresh();
    const url = new URL('/api/qknow/authorize', accountOrigin);
    url.search = new URLSearchParams({
      state,
      challenge: createHash('sha256').update(verifier).digest('base64url'),
      client:
        origin === alias
          ? 'vercel'
          : origin.startsWith('http:')
            ? 'local'
            : 'site',
    }).toString();
    const response = NextResponse.redirect(url, { headers });
    response.cookies.set(
      flowCookie,
      JSON.stringify({
        state,
        verifier,
        next: destination(req.nextUrl.searchParams.get('next')),
      }),
      { ...cookieOptions, maxAge: 600 },
    );
    return response;
  }
  if (action === 'callback') {
    let result = NextResponse.redirect(origin + '/login?error=expired', {
      headers,
    });
    try {
      const flow = JSON.parse(req.cookies.get(flowCookie)?.value || '{}');
      const state = req.nextUrl.searchParams.get('state') || '';
      const code = req.nextUrl.searchParams.get('code') || '';
      const proof = /^[a-zA-Z0-9_-]{43}$/;
      if (
        proof.test(code) &&
        proof.test(state) &&
        proof.test(flow.state) &&
        proof.test(flow.verifier) &&
        timingSafeEqual(Buffer.from(state), Buffer.from(flow.state))
      ) {
        const exchange = await service('exchange', undefined, {
          code,
          verifier: flow.verifier,
        });
        if (exchange.ok) {
          const { token } = await exchange.json();
          if (proof.test(token)) {
            result = NextResponse.redirect(origin + destination(flow.next), {
              headers,
            });
            result.cookies.set(tokenCookie, token, {
              ...cookieOptions,
              maxAge: 7 * 24 * 60 * 60,
            });
          }
        } else if (exchange.status >= 500)
          result = NextResponse.redirect(origin + '/login?error=unavailable', {
            headers,
          });
      }
    } catch {
      result = NextResponse.redirect(origin + '/login?error=unavailable', {
        headers,
      });
    }
    result.cookies.set(flowCookie, '', { ...cookieOptions, maxAge: 0 });
    return result;
  }
  return new Response(null, { status: 404, headers });
}
export async function POST(req: NextRequest, { params }: Context) {
  if ((await params).action !== 'logout')
    return new Response(null, { status: 404 });
  const origin = clientOrigin(req);
  if (req.headers.get('origin') !== origin)
    return new Response(null, { status: 403 });
  const token = req.cookies.get(tokenCookie)?.value;
  if (token) {
    const revoked = await service('logout', token);
    if (!revoked.ok && revoked.status !== 401)
      return new Response('Could not sign out. Please retry.', {
        status: 503,
        headers,
      });
  }
  const result = NextResponse.redirect(origin + '/login', {
    status: 303,
    headers,
  });
  result.cookies.set(tokenCookie, '', { ...cookieOptions, maxAge: 0 });
  return result;
}

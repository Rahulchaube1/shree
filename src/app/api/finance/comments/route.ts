import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { service, tokenCookie } from '@/lib/account/service';
import { isTicker } from '@/lib/finance/market';
export const dynamic = 'force-dynamic';
async function handle(req: Request) {
  const token = (await cookies()).get(tokenCookie)?.value;
  if (!token)
    return Response.json(
      { message: 'Sign in to join the discussion.' },
      { status: 401 },
    );
  const p = new URL(req.url).searchParams;
  const sym = (p.get('symbol') || '').toUpperCase(),
    article = p.get('article');
  let topic = '';
  if (article && article.length <= 2500) {
    try {
      const u = new URL(article);
      if (u.protocol === 'https:' && !u.username && !u.password) {
        u.hash = '';
        for (const k of [...u.searchParams.keys()])
          if (k.startsWith('utm_')) u.searchParams.delete(k);
        topic = 'article:' + createHash('sha256').update(u.href).digest('hex');
      }
    } catch {}
  } else if (isTicker(sym)) topic = 'symbol:' + sym;
  if (!topic)
    return Response.json({ message: 'Invalid discussion.' }, { status: 400 });
  try {
    const op = (
      { GET: 'list', POST: 'post', PATCH: 'edit', DELETE: 'delete' } as Record<
        string,
        string
      >
    )[req.method];
    const input = req.method === 'GET' ? {} : await req.json();
    const before = p.get('before');
    const res = await service('comments', token, {
      op,
      topic,
      id: input.id,
      text: input.text,
      before: before ? Number(before) : undefined,
    });
    return Response.json(await res.json(), {
      status: res.status,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch {
    return Response.json(
      { message: 'Discussion unavailable. Try again.' },
      { status: 503 },
    );
  }
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };

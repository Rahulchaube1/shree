import { lookup } from 'node:dns/promises';
import https from 'node:https';
import ipaddr from 'ipaddr.js';

// Resolve once and connect to that address. Repeat validation on every redirect.
export async function readPublicURL(
  input: string | URL,
  limit = 2_000_000,
  redirects = 3,
  signal?: AbortSignal,
): Promise<Response> {
  const url = new URL(input);
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    (url.port && url.port !== '443')
  )
    throw new Error('Use a public HTTPS address.');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = await lookup(host, { all: true });
  if (
    !addresses.length ||
    addresses.some((a) => ipaddr.process(a.address).range() !== 'unicast')
  )
    throw new Error('This address is not public.');
  const address = addresses.find((a) => a.family === 4) || addresses[0];
  const result = await new Promise<{
    status: number;
    headers: Record<string, string>;
    body: Buffer;
  }>((resolve, reject) => {
    const req = https.get(
      url,
      {
        family: address.family,
        lookup: (_name, _opts, cb) => cb(null, address.address, address.family),
        headers: {
          'User-Agent': 'EverestQ Qknow/1.0',
          'Accept-Encoding': 'identity',
        },
        signal: signal ?? AbortSignal.timeout(8500),
      },
      (res) => {
        let size = 0;
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > limit) req.destroy(new Error('Page too large.'));
          else chunks.push(chunk);
        });
        res.on('error', reject);
        res.on('end', () =>
          resolve({
            status: res.statusCode || 502,
            headers: {
              'content-type': String(res.headers['content-type'] || ''),
              location: String(res.headers.location || ''),
            },
            body: Buffer.concat(chunks),
          }),
        );
      },
    );
    req.on('error', reject);
  });
  if (
    result.status >= 300 &&
    result.status < 400 &&
    result.headers.location &&
    redirects > 0
  )
    return readPublicURL(
      new URL(result.headers.location, url),
      limit,
      redirects - 1,
      signal,
    );
  return new Response(new Uint8Array(result.body), {
    status: result.status,
    headers: result.headers,
  });
}

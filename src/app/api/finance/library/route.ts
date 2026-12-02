import { createHash } from 'node:crypto';
import { z } from 'zod';
import { workspaceStore } from '@/lib/account/service';
import { isTicker, type FinanceRecord } from '@/lib/finance/market';
export const dynamic = 'force-dynamic';
const parent = 'finance-v1';
const ticker = z.string().trim().toUpperCase().refine(isTicker);
const list = z.string().regex(/^(watch|portfolio|[a-f0-9-]{36})$/);
const number = z.number().finite().min(0).max(1e13);
const alert = z.object({
  kind: z.literal('alert'),
  symbol: ticker,
  target: number.positive(),
  direction: z.enum(['above', 'below']),
});
const schemas = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('list'),
    list,
    name: z.string().trim().min(1).max(50),
    category: z.enum(['watch', 'portfolio']),
  }),
  z.object({ kind: z.literal('watch'), list, symbol: ticker }),
  z.object({
    kind: z.literal('holding'),
    list,
    symbol: ticker,
    units: number.positive(),
    cost: number,
    currency: z.string().regex(/^[A-Za-z]{3,5}$/),
  }),
  alert,
]);
type Entry = z.infer<typeof schemas>;
type Stored =
  | (Entry & { inactive?: boolean })
  | { kind: 'initialized'; watch: string[]; alerts: z.infer<typeof alert>[] };
function id(row: Entry) {
  const parts = [
    row.kind,
    'list' in row ? row.list : '',
    'symbol' in row ? row.symbol : '',
  ];
  return (
    'finance:' +
    createHash('sha256').update(JSON.stringify(parts)).digest('hex')
  );
}
async function library(store: Awaited<ReturnType<typeof workspaceStore>>) {
  const records = await store.list<Stored>('settings', parent);
  const seed = records.find(
    (r): r is Extract<Stored, { kind: 'initialized' }> =>
      r.kind === 'initialized',
  );
  const rows = new Map<string, FinanceRecord>();
  for (const symbol of seed?.watch || []) {
    const r = { kind: 'watch' as const, list: 'watch', symbol };
    rows.set(id(r), r);
  }
  for (const r of seed?.alerts || []) rows.set(id(r), r);
  for (const r of records)
    if (r.kind !== 'initialized') {
      if (r.inactive) rows.delete(id(r));
      else rows.set(id(r), r);
    }
  return { initialized: !!seed, rows: [...rows.values()] };
}
export async function GET() {
  try {
    return Response.json(await library(await workspaceStore()));
  } catch {
    return Response.json(
      { message: 'Your finance library could not be opened.' },
      { status: 503 },
    );
  }
}
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const store = await workspaceStore();
    if (body.action === 'initialize') {
      const seed = z
        .object({
          watch: z.array(ticker).max(100),
          alerts: z.array(alert).max(100),
        })
        .parse(body);
      await store.create(
        'settings',
        'finance:initialized',
        { kind: 'initialized', ...seed },
        parent,
      );
    } else {
      if (body.action !== 'save' && body.action !== 'remove')
        throw new Error('input');
      const row = schemas.parse(body.row);
      if (
        row.kind === 'list' &&
        (['watch', 'portfolio'].includes(row.list) || body.action === 'remove')
      )
        throw new Error('input');
      if (
        (row.kind === 'watch' || row.kind === 'holding') &&
        row.list !== (row.kind === 'watch' ? 'watch' : 'portfolio')
      ) {
        const collection = await store.get<Extract<Entry, { kind: 'list' }>>(
          'settings',
          id({ kind: 'list', list: row.list, name: '', category: 'watch' }),
        );
        if (
          !collection ||
          collection.category !== (row.kind === 'watch' ? 'watch' : 'portfolio')
        )
          throw new Error('input');
      }
      const data = { ...row, inactive: body.action === 'remove' },
        key = id(row);
      await store.create('settings', key, data, parent);
      await store.patch('settings', key, data);
    }
    return Response.json(await library(store));
  } catch (e) {
    const invalid =
      e instanceof z.ZodError ||
      e instanceof SyntaxError ||
      (e instanceof Error && e.message === 'input');
    return Response.json(
      {
        message: invalid
          ? 'Check the collection, ticker and amounts.'
          : 'Your change could not be saved. Try again.',
      },
      { status: invalid ? 400 : 503 },
    );
  }
}

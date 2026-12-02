import { z } from 'zod';
import { workspaceStore } from '@/lib/account/service';
import { storyId } from './rss';
import {
  cleanKey,
  editions,
  emptyProfile,
  topics,
  signalsFromTitles,
  webURL,
  type Profile,
  type Article,
  type Choice,
  type Topic,
  type Edition,
} from './model';
const ns = 'discover-v1';
const phrase = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine((s) => !/[<>\u0000-\u001f]/.test(s));
const href = z
  .string()
  .max(3000)
  .refine((s) => Boolean(webURL(s)))
  .transform((s) => webURL(s));
const date = z
  .string()
  .max(45)
  .refine((s) => Number.isFinite(Date.parse(s)))
  .nullable();
const report = z.object({
  url: href,
  title: z.string().trim().min(1).max(500),
  source: phrase,
  publishedAt: date,
});
const snapshot = report.extend({
  content: z.string().max(500),
  thumbnail: z.union([z.literal(''), href]),
  topic: z.enum(Object.keys(topics) as [Topic, ...Topic[]]),
  related: z.array(report).max(10),
});
const choice = z.object({
  kind: z.enum(['topic', 'term', 'outlet', 'mute', 'place', 'hide', 'save']),
  value: phrase,
  on: z.boolean(),
  article: snapshot.optional(),
});
const config = z
  .object({
    kind: z.literal('preferences'),
    edition: z
      .enum(Object.keys(editions) as [Edition, ...Edition[]])
      .optional(),
    activity: z.boolean().optional(),
  })
  .refine((p) => p.edition !== undefined || p.activity !== undefined);
export const settingsChange = z.union([choice, config]);
type Row = {
  kind: Choice | 'preferences';
  value?: string;
  article?: Article;
  activity?: boolean;
  edition?: Edition;
};
const slots = {
  topic: 'topics',
  term: 'terms',
  place: 'places',
  mute: 'muted',
  hide: 'hidden',
  outlet: 'outlets',
} as const;
export async function profile() {
  const store = await workspaceStore(),
    rows = await store.list<Row>('settings', ns);
  const p: Profile = structuredClone(emptyProfile);
  for (const row of rows) {
    if (row.kind === 'preferences') {
      p.activity = row.activity === true;
      if (row.edition && Object.hasOwn(editions, row.edition))
        p.edition = row.edition;
    } else if (row.kind === 'save' && row.article) p.saved.unshift(row.article);
    else if (row.kind !== 'save' && Object.hasOwn(slots, row.kind) && row.value)
      (p[slots[row.kind]] as string[]).push(row.value);
  }
  if (p.activity)
    p.inferred = signalsFromTitles(
      await store.list<{ title?: string; createdAt?: string }>('chats'),
    );
  return p;
}
export async function change(p: z.infer<typeof settingsChange>) {
  const store = await workspaceStore();
  if (p.kind === 'preferences') {
    const id = ns + ':settings';
    await store.create('settings', id, { kind: 'preferences' }, ns);
    await store.patch('settings', id, p);
    return true;
  }
  if (
    (p.kind === 'topic' && !Object.hasOwn(topics, p.value)) ||
    ((p.kind === 'hide' || p.kind === 'save') &&
      !/^[a-f0-9]{32}$/.test(p.value))
  )
    return false;
  const id = ns + ':' + p.kind + ':' + storyId(cleanKey(p.value));
  if (!p.on) {
    await store.remove('settings', id);
    return true;
  }
  let article: Article | undefined;
  if (p.kind === 'save') {
    if (!p.article || p.value !== storyId(p.article.url)) return false;
    article = {
      ...p.article,
      id: p.value,
      sourceUrl: '',
      feedUrl: '',
      via: 'saved',
    };
  }
  await store.create(
    'settings',
    id,
    { kind: p.kind, value: p.value, article },
    ns,
  );
  return true;
}

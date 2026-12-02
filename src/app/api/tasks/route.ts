import db from '@/lib/db';
import { tasks } from '@/lib/db/schema';
import {
  searchBingNews,
  searchCrossref,
  searchGoogleNews,
  searchSearxng,
} from '@/lib/searxng';
import { callQknowAi } from '@/lib/qknowAi';
import { desc, eq } from 'drizzle-orm';
import crypto from 'node:crypto';

export const dynamic = 'force-dynamic';

export const GET = async () => {
  try {
    const list = await db
      .select()
      .from(tasks)
      .orderBy(desc(tasks.createdAt))
      .all();
    return Response.json({ tasks: list }, { status: 200 });
  } catch (err) {
    console.error('Error fetching tasks:', err);
    return Response.json({ message: 'Failed to load tasks' }, { status: 500 });
  }
};

export const POST = async (req: Request) => {
  try {
    const body = await req.json();
    const title = String(body.title || '').trim();
    const prompt = String(body.prompt || '').trim();
    if (!title || !prompt) {
      return Response.json(
        { message: 'Title and research prompt are required' },
        { status: 400 },
      );
    }

    const item = {
      id: `task-${crypto.randomBytes(8).toString('hex')}`,
      title,
      prompt,
      frequency: String(body.frequency || 'daily'),
      sources: Array.isArray(body.sources) ? body.sources : ['web'],
      enabled: 1,
      lastRunAt: null,
      lastResult: null,
      lastSources: [],
      createdAt: new Date().toISOString(),
    };

    await db.insert(tasks).values(item).execute();
    return Response.json({ task: item }, { status: 201 });
  } catch (err) {
    console.error('Error creating task:', err);
    return Response.json({ message: 'Failed to create task' }, { status: 500 });
  }
};

export const PATCH = async (req: Request) => {
  try {
    const body = await req.json();
    const id = String(body.id || '').trim();
    if (!id) {
      return Response.json({ message: 'Task id is required' }, { status: 400 });
    }

    const existing = await db
      .select()
      .from(tasks)
      .where(eq(tasks.id, id))
      .get();
    if (!existing) {
      return Response.json({ message: 'Task not found' }, { status: 404 });
    }

    if (body.action === 'run') {
      const isAcademic = existing.sources?.includes('academic');
      const [bingNews, extra] = await Promise.all([
        searchBingNews(existing.prompt, 5),
        isAcademic
          ? searchCrossref(existing.prompt, 4)
          : searchGoogleNews(existing.prompt, 4),
      ]);

      let results = [...bingNews, ...extra];
      if (results.length === 0) {
        const fallback = await searchSearxng(existing.prompt);
        results = fallback.results || [];
      }

      // Deduplicate by URL
      const seen = new Set<string>();
      results = results
        .filter((r) => {
          const k = (r.url || '').toLowerCase().trim();
          if (!k || seen.has(k)) return false;
          seen.add(k);
          return true;
        })
        .slice(0, 6);

      const now = new Date().toISOString();
      const stamp = new Date(now).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });

      const sourceCtx = results
        .map(
          (r, i) =>
            `[${i + 1}] ${r.title}${r.publishedDate ? ` (${r.publishedDate})` : ''}\n${(r.content || '').slice(0, 260)}`,
        )
        .join('\n\n');

      const aiBriefing =
        results.length > 0
          ? await callQknowAi(
              [
                {
                  role: 'system',
                  content: `You are Qknow Tasks, an executive intelligence briefing analyst. Write a concise, high-signal live briefing in Markdown with a 1-sentence headline takeaway followed by 3-5 crisp bullet points citing the sources strictly as [1], [2], etc. Start with "### Live Briefing — ${stamp}".`,
                },
                {
                  role: 'user',
                  content: `Monitor Topic: "${existing.title}"\nResearch Query: "${existing.prompt}"\n\nLive Retrieved Updates:\n${sourceCtx}`,
                },
              ],
              { timeoutMs: 14000, temperature: 0.25 },
            )
          : null;

      const fallbackBullets = results
        .map((r, i) => {
          const snippet = (r.content || r.title || '')
            .split(/(?<=[.!?])\s+/)
            .slice(0, 2)
            .join(' ')
            .slice(0, 240);
          return `- **${r.title}** [${i + 1}]: ${snippet}`;
        })
        .join('\n');

      const summary =
        aiBriefing ||
        (results.length > 0
          ? `### Live Briefing — ${stamp}\n\nFound **${results.length} fresh updates** for *"${existing.prompt}"*:\n\n${fallbackBullets}`
          : `Checked live sources for *"${existing.prompt}"* at ${stamp} — no new items matched this query.`);

      const savedSources = results.map((r) => ({
        title: r.title,
        url: r.url,
      }));

      await db
        .update(tasks)
        .set({
          lastRunAt: now,
          lastResult: summary,
          lastSources: savedSources,
        })
        .where(eq(tasks.id, id))
        .execute();

      const updated = await db
        .select()
        .from(tasks)
        .where(eq(tasks.id, id))
        .get();

      return Response.json({ task: updated }, { status: 200 });
    }

    await db
      .update(tasks)
      .set({
        ...(body.enabled !== undefined
          ? { enabled: body.enabled ? 1 : 0 }
          : {}),
        ...(body.frequency !== undefined
          ? { frequency: String(body.frequency) }
          : {}),
        ...(body.title !== undefined
          ? { title: String(body.title).trim() }
          : {}),
        ...(body.prompt !== undefined
          ? { prompt: String(body.prompt).trim() }
          : {}),
      })
      .where(eq(tasks.id, id))
      .execute();

    const updated = await db
      .select()
      .from(tasks)
      .where(eq(tasks.id, id))
      .get();

    return Response.json({ task: updated }, { status: 200 });
  } catch (err) {
    console.error('Error updating/running task:', err);
    return Response.json(
      { message: 'Failed to update task' },
      { status: 500 },
    );
  }
};

export const DELETE = async (req: Request) => {
  try {
    const id = new URL(req.url).searchParams.get('id');
    if (!id) {
      return Response.json({ message: 'Task id is required' }, { status: 400 });
    }
    await db.delete(tasks).where(eq(tasks.id, id)).execute();
    return Response.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error('Error deleting task:', err);
    return Response.json({ message: 'Failed to delete task' }, { status: 500 });
  }
};

import db from '@/lib/db';
import { pages } from '@/lib/db/schema';
import { searchSearxng } from '@/lib/searxng';
import { callQknowAi } from '@/lib/qknowAi';
import { desc, eq } from 'drizzle-orm';
import crypto from 'node:crypto';

export const dynamic = 'force-dynamic';

export const GET = async () => {
  try {
    const list = await db
      .select()
      .from(pages)
      .orderBy(desc(pages.updatedAt))
      .all();
    return Response.json({ pages: list }, { status: 200 });
  } catch (err) {
    console.error('Error fetching pages:', err);
    return Response.json({ message: 'Failed to load pages' }, { status: 500 });
  }
};

export const POST = async (req: Request) => {
  try {
    const body = await req.json();
    const title = String(body.title || '').trim();
    if (!title) {
      return Response.json({ message: 'Title is required' }, { status: 400 });
    }

    let content = String(body.content || '').trim();
    let sources: Array<{ title: string; url: string; content?: string }> =
      Array.isArray(body.sources) ? body.sources : [];
    let coverImage = String(body.coverImage || '').trim();

    if (!content) {
      const [webRes, imgRes] = await Promise.all([
        searchSearxng(title),
        searchSearxng(title, { engines: ['google images'] }),
      ]);

      const found = (webRes.results || []).slice(0, 7);
      sources = found.map((r) => ({
        title: r.title,
        url: r.url,
        content: r.content,
      }));

      if (!coverImage && imgRes.results?.[0]?.img_src) {
        coverImage = imgRes.results[0].img_src;
      }

      const ctx = found
        .map(
          (s, i) =>
            `[${i + 1}] ${s.title} (${s.url})\n${(s.content || '').slice(0, 320)}`,
        )
        .join('\n\n');

      const aiArticle = await callQknowAi(
        [
          {
            role: 'system',
            content: `You are Qknow Pages, an authoritative magazine-grade research author. Write a richly structured editorial report in Markdown with sections: ## Executive Summary, ## Key Developments & Analysis, ## Strategic Implications & Outlook, and a compact comparison or takeaways list. Cite provided sources inline as [1], [2]. Do not repeat the top H1 title.`,
          },
          {
            role: 'user',
            content: `Topic: "${title}"\n\nRetrieved Live Sources:\n${ctx || 'Use accurate, well-structured domain expertise.'}`,
          },
        ],
        { timeoutMs: 18000, temperature: 0.35 },
      );

      if (aiArticle) {
        content = aiArticle;
      } else if (found.length > 0) {
        const sorted = [...found].sort(
          (a, b) => (b.content?.length || 0) - (a.content?.length || 0),
        );
        const lead = sorted[0];
        const bullets = sorted
          .slice(0, 5)
          .map((s, idx) => {
            const excerpt = (s.content || s.title || '')
              .split(/(?<=[.!?])\s+/)
              .slice(0, 2)
              .join(' ');
            return `### ${idx + 1}. ${s.title.replace(/\s+[—–-]\s+Wikipedia$/i, '')}\n\n${excerpt}\n\n*Source: [${s.url}](${s.url})*`;
          })
          .join('\n\n');

        content = `## Executive Summary\n\n${lead.content || ''}\n\n## Deep-Dive Analysis\n\n${bullets}`;
      } else {
        content = `## Overview\n\nResearch brief initialized for **${title}**. Edit this Qknow Page directly to expand your findings.`;
      }
    } else if (!coverImage) {
      try {
        const imgRes = await searchSearxng(title, {
          engines: ['google images'],
        });
        if (imgRes.results?.[0]?.img_src) {
          coverImage = imgRes.results[0].img_src;
        }
      } catch {
        // optional cover image
      }
    }

    const now = new Date().toISOString();
    const item = {
      id: `page-${crypto.randomBytes(8).toString('hex')}`,
      title,
      subtitle:
        String(body.subtitle || '').trim() ||
        `Published Qknow Research Brief · ${sources.length} verified sources`,
      coverImage,
      content,
      sources,
      sourceChatId: body.sourceChatId ? String(body.sourceChatId) : null,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(pages).values(item).execute();
    return Response.json({ page: item }, { status: 201 });
  } catch (err) {
    console.error('Error creating page:', err);
    return Response.json({ message: 'Failed to create page' }, { status: 500 });
  }
};

export const PATCH = async (req: Request) => {
  try {
    const body = await req.json();
    const id = String(body.id || '').trim();
    if (!id) {
      return Response.json({ message: 'Page id is required' }, { status: 400 });
    }

    await db
      .update(pages)
      .set({
        ...(body.title !== undefined
          ? { title: String(body.title).trim() }
          : {}),
        ...(body.subtitle !== undefined
          ? { subtitle: String(body.subtitle).trim() }
          : {}),
        ...(body.content !== undefined
          ? { content: String(body.content) }
          : {}),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(pages.id, id))
      .execute();

    const updated = await db
      .select()
      .from(pages)
      .where(eq(pages.id, id))
      .get();

    return Response.json({ page: updated }, { status: 200 });
  } catch (err) {
    console.error('Error updating page:', err);
    return Response.json({ message: 'Failed to update page' }, { status: 500 });
  }
};

export const DELETE = async (req: Request) => {
  try {
    const id = new URL(req.url).searchParams.get('id');
    if (!id) {
      return Response.json({ message: 'Page id is required' }, { status: 400 });
    }
    await db.delete(pages).where(eq(pages.id, id)).execute();
    return Response.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error('Error deleting page:', err);
    return Response.json({ message: 'Failed to delete page' }, { status: 500 });
  }
};

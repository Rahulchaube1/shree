import db from '@/lib/db';
import { spaces } from '@/lib/db/schema';
import { desc, eq } from 'drizzle-orm';
import crypto from 'node:crypto';

export const dynamic = 'force-dynamic';

export const GET = async () => {
  try {
    const list = await db
      .select()
      .from(spaces)
      .orderBy(desc(spaces.createdAt))
      .all();
    return Response.json({ spaces: list }, { status: 200 });
  } catch (err) {
    console.error('Error fetching spaces:', err);
    return Response.json({ message: 'Failed to load spaces' }, { status: 500 });
  }
};

export const POST = async (req: Request) => {
  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    if (!name) {
      return Response.json(
        { message: 'Space name is required' },
        { status: 400 },
      );
    }

    const item = {
      id: `space-${crypto.randomBytes(8).toString('hex')}`,
      name,
      description: String(body.description || '').trim(),
      instructions: String(body.instructions || '').trim(),
      icon: String(body.icon || 'sparkles'),
      pinnedUrls: Array.isArray(body.pinnedUrls)
        ? body.pinnedUrls.map((u: any) => String(u).trim()).filter(Boolean)
        : [],
      createdAt: new Date().toISOString(),
    };

    await db.insert(spaces).values(item).execute();
    return Response.json({ space: item }, { status: 201 });
  } catch (err) {
    console.error('Error creating space:', err);
    return Response.json({ message: 'Failed to create space' }, { status: 500 });
  }
};

export const PATCH = async (req: Request) => {
  try {
    const body = await req.json();
    const id = String(body.id || '').trim();
    if (!id) {
      return Response.json({ message: 'Space id is required' }, { status: 400 });
    }

    await db
      .update(spaces)
      .set({
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.description !== undefined
          ? { description: String(body.description).trim() }
          : {}),
        ...(body.instructions !== undefined
          ? { instructions: String(body.instructions).trim() }
          : {}),
        ...(body.icon !== undefined ? { icon: String(body.icon) } : {}),
        ...(Array.isArray(body.pinnedUrls)
          ? {
              pinnedUrls: body.pinnedUrls
                .map((u: any) => String(u).trim())
                .filter(Boolean),
            }
          : {}),
      })
      .where(eq(spaces.id, id))
      .execute();

    const updated = await db
      .select()
      .from(spaces)
      .where(eq(spaces.id, id))
      .get();

    return Response.json({ space: updated }, { status: 200 });
  } catch (err) {
    console.error('Error updating space:', err);
    return Response.json({ message: 'Failed to update space' }, { status: 500 });
  }
};

export const DELETE = async (req: Request) => {
  try {
    const id = new URL(req.url).searchParams.get('id');
    if (!id) {
      return Response.json({ message: 'Space id is required' }, { status: 400 });
    }
    await db.delete(spaces).where(eq(spaces.id, id)).execute();
    return Response.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error('Error deleting space:', err);
    return Response.json({ message: 'Failed to delete space' }, { status: 500 });
  }
};

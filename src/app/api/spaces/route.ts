import { workspaceStore } from '@/lib/account/service';
import crypto from 'node:crypto';

export const dynamic = 'force-dynamic';

export const GET = async () => {
  try {
    const list = await (await workspaceStore()).list('spaces');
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

    await (await workspaceStore()).create('spaces',item.id,item);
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

    const updated = await (await workspaceStore()).patch('spaces',id,{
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
      });
    if (!updated) return Response.json({message:'Item not found.'},{status:404});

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
    await (await workspaceStore()).remove('spaces',id);
    return Response.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error('Error deleting space:', err);
    return Response.json({ message: 'Failed to delete space' }, { status: 500 });
  }
};

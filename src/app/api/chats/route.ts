import { workspaceStore } from '@/lib/account/service';
export const GET = async (req: Request) => {
  try {
    const chats = await (await workspaceStore()).list('chats');
    return Response.json({ chats: chats }, { status: 200 });
  } catch (err) {
    console.error('Error in getting chats: ', err);
    return Response.json(
      { message: 'An error has occurred.' },
      { status: 500 },
    );
  }
};

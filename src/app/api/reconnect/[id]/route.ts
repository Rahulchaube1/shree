import { workspaceStore } from '@/lib/account/service';
export const maxDuration = 240;
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params,
    store = await workspaceStore();
  let turn = await store.stream(id);
  if (!turn)
    return Response.json({ message: 'Session not found.' }, { status: 404 });
  const encoder = new TextEncoder();
  let cancelled = false;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) => {
        if (!cancelled)
          controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
      };
      const deadline = Date.now() + 230000;
      let seenRevision = 0;
      try {
        while (
          turn?.status === 'answering' &&
          Date.now() < deadline &&
          !req.signal.aborted &&
          !cancelled
        ) {
          if (turn.progressRevision && turn.progressRevision !== seenRevision) {
            for (const block of turn.responseBlocks || [])
              send({ type: 'block', block });
            seenRevision = turn.progressRevision;
          }
          await new Promise((r) => setTimeout(r, 1600));
          turn = await store.stream(id);
        }
        if (turn?.status === 'completed') {
          for (const block of turn.responseBlocks || [])
            send({ type: 'block', block });
          send({ type: 'messageEnd' });
        } else
          send({
            type: 'error',
            data:
              turn?.status === 'answering'
                ? 'This answer is still running. Reopen the conversation to check its progress.'
                : 'This answer was interrupted. Please retry it.',
          });
      } catch {
        send({ type: 'error', data: 'Could not reconnect to this answer.' });
      } finally {
        if (!cancelled) controller.close();
      }
    },
    cancel() {
      cancelled = true;
    },
  });
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'private, no-store',
    },
  });
}

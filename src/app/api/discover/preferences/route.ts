import { profile, change, settingsChange } from '@/lib/discover/preferences';
const headers = { 'Cache-Control': 'private, no-store' };
export async function GET() {
  try {
    return Response.json(await profile(), { headers });
  } catch {
    return Response.json(
      { message: 'Your reading preferences could not be loaded.' },
      { status: 503, headers },
    );
  }
}
export async function PATCH(req: Request) {
  let input: unknown;
  try {
    const body = await req.text();
    if (body.length > 48000)
      return Response.json(
        { message: 'Selection is too large.' },
        { status: 413, headers },
      );
    input = JSON.parse(body);
  } catch {
    return Response.json(
      { message: 'Invalid selection.' },
      { status: 400, headers },
    );
  }
  const valid = settingsChange.safeParse(input);
  if (!valid.success)
    return Response.json(
      { message: 'Invalid reading preference.' },
      { status: 400, headers },
    );
  try {
    if (!(await change(valid.data)))
      return Response.json(
        { message: 'Invalid story or topic.' },
        { status: 400, headers },
      );
    return Response.json(await profile(), { headers });
  } catch {
    return Response.json(
      {
        message:
          'Your change could not be confirmed. Refresh to check your preferences.',
      },
      { status: 503, headers },
    );
  }
}

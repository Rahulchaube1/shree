import { z } from 'zod';
import Scraper from '@/lib/scraper';
import { comparePassage } from '@/lib/searchNotes';

export const runtime = 'nodejs';
export const maxDuration = 15;

const requestSchema = z.object({
  url: z
    .string()
    .max(2048)
    .url()
    .refine((v) => v.startsWith('https://')),
  passage: z.string().trim().min(24).max(700),
});
export async function POST(req: Request) {
  const parsed = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { message: 'Choose a passage from a public HTTPS source.' },
      { status: 400 },
    );
  const { url, passage } = parsed.data;
  const { body } = await Scraper.scrape(url, AbortSignal.timeout(7000));
  return Response.json(
    {
      status: comparePassage(body, passage),
      checkedAt: new Date().toISOString(),
    },
    {
      headers: { 'Cache-Control': 'private, no-store' },
    },
  );
}

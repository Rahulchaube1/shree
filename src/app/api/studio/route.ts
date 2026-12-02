import { workspaceStore } from '@/lib/account/service';
import { searchSearxng } from '@/lib/searxng';
import { callQknowAi, gatewayToken } from '@/lib/qknowAi';
import crypto from 'node:crypto';
import { tmpdir } from 'node:os';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import { saveMedia } from '@/lib/account/media';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

export const runtime = 'nodejs';
export const maxDuration = 240;
export const dynamic = 'force-dynamic';

const execFileAsync = promisify(execFile);

const DIMENSIONS: Record<string, { w: number; h: number }> = {
  '16:9': { w: 960, h: 540 },
  '1:1': { w: 768, h: 768 },
  '9:16': { w: 540, h: 960 },
  '4:3': { w: 800, h: 600 },
};

const STYLE_PROMPTS: Record<string, string> = {
  photorealistic:
    'ultra detailed photorealistic photography, crisp natural lighting, 8k DSLR, no text',
  cinematic:
    'cinematic film still, anamorphic lens, dramatic lighting, rich atmospheric depth, no text',
  editorial:
    'minimalist editorial magazine illustration, clean refined color palette, award-winning art direction, no text',
  '3d': 'high-craft 3D isometric studio render, soft global illumination, sleek matte materials, no text',
  anime:
    'high-definition studio anime key visual, expressive lighting, detailed background art, no text',
  architectural:
    'architectural visualization, glass and stone geometry, golden hour sunlight, no text',
};

class ImageGenerationUnavailable extends Error {}

async function generateImage(
  prompt: string,
  style: string,
  width: number,
  height: number,
  seed: number,
): Promise<{ buffer: Buffer; engine: string }> {
  const gateway = await gatewayToken();
  const direct = !gateway && process.env.OPENAI_API_KEY;
  if (!gateway && !direct) throw new ImageGenerationUnavailable();
  const endpoint = gateway
    ? 'https://ai-gateway.vercel.sh/v1'
    : 'https://api.openai.com/v1';
  // The gateway uses image models through the Images API, independently of text generation.
  const size =
    width === height ? '1024x1024' : width > height ? '1536x1024' : '1024x1536';
  try {
    const requestImage = () =>
      fetch(endpoint + '/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + (gateway || direct),
        },
        body: JSON.stringify({
          model: gateway
            ? process.env.QKNOW_IMAGE_MODEL || 'bfl/flux-2-klein-4b'
            : 'gpt-image-1',
          prompt:
            prompt +
            '\nVisual style: ' +
            (STYLE_PROMPTS[style] || STYLE_PROMPTS.photorealistic),
          size,
          n: 1,
          ...(gateway ? { seed } : {}),
        }),
        signal: AbortSignal.timeout(85000),
      });
    let result = await requestImage();
    if ([502, 503, 504].includes(result.status)) {
      await result.body?.cancel();
      result = await requestImage();
    }
    if (!result.ok) throw new Error('Image service returned ' + result.status);
    const image = (await result.json()).data?.[0]?.b64_json;
    if (typeof image !== 'string' || !image)
      throw new Error('Image service returned an empty image');
    const buffer = await sharp(Buffer.from(image, 'base64'))
      .resize(width, height, { fit: 'cover' })
      .jpeg({ quality: 90 })
      .toBuffer();
    return { buffer, engine: 'EverestQ Qknow Image' };
  } catch (error) {
    console.warn(
      'Qknow Studio image generation:',
      error instanceof Error ? error.message : 'Unavailable',
    );
    throw new ImageGenerationUnavailable();
  }
}

const deriveThreeCinematicFrames = async (
  heroPath: string,
  outDir: string,
  id: string,
  w: number,
  h: number,
): Promise<{ paths: string[]; urls: string[] }> => {
  const frames = [1, 2, 3].map((n) =>
    path.join(outDir, id + '-frame-' + n + '.jpg'),
  );
  const adjustments = [
    'eq=contrast=1.04:saturation=1.08',
    'crop=iw*0.72:ih*0.72:iw*0.18:ih*0.12,eq=contrast=1.08:saturation=1.15',
    'crop=iw*0.78:ih*0.78:iw*0.04:ih*0.14,colorbalance=rs=0.06:gs=0.02:bs=-0.04,eq=contrast=1.06:saturation=1.12',
  ];
  for (const [index, adjustment] of adjustments.entries()) {
    const filter =
      adjustment +
      ',scale=' +
      w +
      ':' +
      h +
      ':force_original_aspect_ratio=increase,crop=' +
      w +
      ':' +
      h;
    await execFileAsync(
      ffmpeg.path,
      [
        '-y',
        '-i',
        heroPath,
        '-vf',
        filter,
        '-frames:v',
        '1',
        '-q:v',
        '2',
        frames[index],
      ],
      { timeout: 15000 },
    );
  }
  return {
    paths: frames,
    urls: [
      `/api/studio/file/${id}-frame-1.jpg`,
      `/api/studio/file/${id}-frame-2.jpg`,
      `/api/studio/file/${id}-frame-3.jpg`,
    ],
  };
};

const escapeHtml = (value: string) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ]!,
  );

function generateFallbackLabHtml(
  prompt: string,
  style: string,
  items: { title: string; content?: string; url: string }[],
) {
  const cards = items.flatMap((item) => {
    try {
      const url = new URL(item.url);
      if (!['https:', 'http:'].includes(url.protocol)) return [];
      return [
        '<article><h2><a rel="noreferrer" target="_blank" href="' +
          escapeHtml(url.href) +
          '">' +
          escapeHtml(item.title) +
          '</a></h2><p>' +
          escapeHtml((item.content || '').slice(0, 300)) +
          '</p><small>' +
          escapeHtml(url.hostname) +
          '</small></article>',
      ];
    } catch {
      return [];
    }
  });
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(prompt)} · Qknow</title>
<style>:root{color-scheme:dark}body{max-width:800px;margin:4vw auto;padding:1rem;background:#212121;color:#f5f5f5;font:16px/1.55 system-ui}h1,h2{line-height:1.2}h1{font-family:Georgia,serif;font-weight:500}input,textarea,article{box-sizing:border-box;background:#303030;color:inherit;border:1px solid #4b4b4b;border-radius:12px;padding:.9rem;width:100%;margin:.4rem 0}a{color:inherit}small{color:#c4c4c4}label{display:block;margin-top:1rem}article[hidden]{display:none}</style>
<body><small>EverestQ Qknow · ${escapeHtml(style)}</small><h1>${escapeHtml(prompt)}</h1><label>Filter sources<input id="filter" type="search"></label><p id="count" aria-live="polite"></p><section>${cards.join('')}</section><label>Research notes<textarea rows="5" placeholder="Write your notes here"></textarea></label>
<script>const cards=Array.from(document.querySelectorAll('article'));function render(){const filter=document.querySelector('input').value.toLowerCase();let count=0;for(const c of cards){c.hidden=!c.textContent.toLowerCase().includes(filter);if(!c.hidden)count++}document.querySelector('#count').textContent=count+' matching source'+(count===1?'':'s')}document.querySelector('input').addEventListener('input',render);render();</script></body></html>`;
}

const generateInteractiveLabHtml = async (prompt: string, style: string) => {
  const searchRes = await searchSearxng(prompt).catch(() => ({ results: [] }));
  const items = (searchRes.results || []).slice(0, 6);

  // Ask Qknow AI to craft a genuinely bespoke interactive HTML5/CSS/JS app tailored to the user's exact topic!
  const sourceBullets = items
    .map(
      (r, i) =>
        `${i + 1}. ${r.title} (${r.url}): ${(r.content || '').slice(0, 220)}`,
    )
    .join('\n');

  const aiHtml = await callQknowAi(
    [
      {
        role: 'system',
        content: `You are Qknow Labs, an expert frontend engineer that outputs a SINGLE self-contained, immediately runnable interactive HTML5 document (<!DOCTYPE html>...) with embedded <style> and <script>.
Design rules:
- Use Qknow's crisp dark theme: background #080807, cards #141311, borders #443b34, text #f5f0eb, muted #c1b6ab, copper accent #eea880.
- Make it genuinely interactive for the requested topic: real interactive tabs, sliders/calculators, filterable comparison tables, sortable charts (pure CSS/SVG bars or radar charts — no external CDN script tags needed), and clickable source links from the provided live findings.
- Output ONLY raw HTML starting with <!DOCTYPE html> and ending with </html>. Do NOT wrap in markdown code fences.`,
      },
      {
        role: 'user',
        content: `Build an interactive "${style || 'Research Dashboard'}" web application for: "${prompt}".\n\nLive retrieved sources you may ground data on:\n${sourceBullets || 'Use accurate domain knowledge.'}`,
      },
    ],
    { timeoutMs: 20000, temperature: 0.35 },
  );

  if (aiHtml) {
    const cleaned = aiHtml
      .replace(/^```html\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    if (
      cleaned.toLowerCase().includes('<!doctype html') &&
      cleaned.toLowerCase().includes('</html>') &&
      cleaned.length > 600
    ) {
      return { html: cleaned, engine: 'Qknow Labs AI App Builder' };
    }
  }

  return {
    html: generateFallbackLabHtml(prompt, style, items),
    engine: 'Qknow Labs Interactive Builder',
  };
};

export const GET = async () => {
  try {
    const list = await (await workspaceStore()).list('studio');
    return Response.json({ assets: list }, { status: 200 });
  } catch (err) {
    console.error('Error fetching studio assets:', err);
    return Response.json(
      { message: 'Failed to load studio gallery' },
      { status: 500 },
    );
  }
};

export const POST = async (req: Request) => {
  let pendingAsset: string | undefined;
  const GENERATED_DIR = fs.mkdtempSync(path.join(tmpdir(), 'qknow-studio-'));
  try {
    const body = await req.json();
    const mode = String(body.mode || 'image'); // 'image' | 'video' | 'lab'
    const prompt = String(body.prompt || '').trim();
    const style = String(body.style || 'cinematic');
    const aspectRatio = String(body.aspectRatio || '16:9');
    const duration = Math.min(12, Math.max(4, Number(body.duration) || 6));

    if (!prompt || prompt.length > 8000) {
      return Response.json(
        { message: 'Enter a prompt of up to 8,000 characters.' },
        { status: 400 },
      );
    }

    const id = `${mode}-${crypto.randomBytes(6).toString('hex')}`;
    const dims = DIMENSIONS[aspectRatio] || DIMENSIONS['16:9'];
    const now = new Date().toISOString();

    if (mode === 'image') {
      const seed = Number(body.seed) || Math.floor(Math.random() * 100000);
      const { buffer, engine } = await generateImage(
        prompt,
        style,
        dims.w,
        dims.h,
        seed,
      );

      const filename = `${id}.jpg`;
      pendingAsset = id;
      await saveMedia(id, filename, buffer);
      const assetUrl = `/api/studio/file/${filename}`;

      const record = {
        id,
        type: 'image',
        prompt,
        style,
        aspectRatio,
        assetUrl,
        thumbnailUrl: assetUrl,
        code: '',
        metadata: { engine, seed, width: dims.w, height: dims.h },
        createdAt: now,
      };

      await (await workspaceStore()).create('studio', record.id, record);
      return Response.json({ asset: record }, { status: 201 });
    }

    if (mode === 'video') {
      const vidW =
        aspectRatio === '9:16' ? 540 : aspectRatio === '1:1' ? 640 : 854;
      const vidH =
        aspectRatio === '9:16' ? 960 : aspectRatio === '1:1' ? 640 : 480;
      const baseSeed = Math.floor(Math.random() * 50000);

      // Make a master frame for the three camera movements.
      const heroW = Math.min(1024, Math.round(vidW * 1.2));
      const heroH = Math.min(1024, Math.round(vidH * 1.2));
      const heroRes = await generateImage(
        prompt,
        style,
        heroW,
        heroH,
        baseSeed,
      );
      const heroPath = path.join(GENERATED_DIR, `${id}-hero.jpg`);
      fs.writeFileSync(heroPath, heroRes.buffer);

      // 2. Derive 3 clean cinematic storyboard keyframes (wide establishing, dynamic detail, warm atmospheric finale)
      const { paths: framePaths, urls: frameUrls } =
        await deriveThreeCinematicFrames(
          heroPath,
          GENERATED_DIR,
          id,
          vidW,
          vidH,
        );

      // Clean up temporary hero master file
      if (fs.existsSync(heroPath)) fs.unlinkSync(heroPath);

      const outFilename = `${id}.mp4`;
      const outPath = path.join(GENERATED_DIR, outFilename);
      const fps = 24;
      const fadeFrames = fps / 2;
      const totalOutDur = Math.round(duration);
      const framesPerSeg = Math.ceil((totalOutDur * fps + 2 * fadeFrames) / 3);
      const bodyEnd = framesPerSeg - fadeFrames;
      const blend = "blend=all_expr='A*(1-T*2)+B*T*2':shortest=1";
      // Smooth Ken Burns zoom-in / pan-right / slow pull-back with dissolve crossfades
      const filterComplex = [
        `[0:v]scale=${vidW * 2}:${vidH * 2}:force_original_aspect_ratio=increase,crop=${vidW * 2}:${vidH * 2},zoompan=z='min(zoom+0.0018,1.18)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${framesPerSeg}:s=${vidW}x${vidH}:fps=${fps},setsar=1[v0]`,
        `[1:v]scale=${vidW * 2}:${vidH * 2}:force_original_aspect_ratio=increase,crop=${vidW * 2}:${vidH * 2},zoompan=z='1.12':x='(iw-iw/zoom)*on/${framesPerSeg}':y='ih/2-(ih/zoom/2)':d=${framesPerSeg}:s=${vidW}x${vidH}:fps=${fps},setsar=1[v1]`,
        `[2:v]scale=${vidW * 2}:${vidH * 2}:force_original_aspect_ratio=increase,crop=${vidW * 2}:${vidH * 2},zoompan=z='max(1.18-0.0018*on,1.0)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${framesPerSeg}:s=${vidW}x${vidH}:fps=${fps},setsar=1[v2]`,
        '[v0]split[first][out0]',
        '[v1]split=3[in1][middle][out1]',
        '[v2]split[in2][last]',
        `[first]trim=end_frame=${bodyEnd},setpts=PTS-STARTPTS[p0]`,
        `[out0]trim=start_frame=${bodyEnd},setpts=PTS-STARTPTS[a0]`,
        `[in1]trim=end_frame=${fadeFrames},setpts=PTS-STARTPTS[b0]`,
        `[middle]trim=start_frame=${fadeFrames}:end_frame=${bodyEnd},setpts=PTS-STARTPTS[p1]`,
        `[out1]trim=start_frame=${bodyEnd},setpts=PTS-STARTPTS[a1]`,
        `[in2]trim=end_frame=${fadeFrames},setpts=PTS-STARTPTS[b1]`,
        `[last]trim=start_frame=${fadeFrames},setpts=PTS-STARTPTS[p2]`,
        `[a0][b0]${blend}[d0]`,
        `[a1][b1]${blend}[d1]`,
        '[p0][d0][p1][d1][p2]concat=n=5:v=1:a=0,format=yuv420p[vout]',
      ].join(';');

      await execFileAsync(
        ffmpeg.path,
        [
          '-y',
          '-i',
          framePaths[0],
          '-i',
          framePaths[1],
          '-i',
          framePaths[2],
          '-filter_complex_threads',
          '2',
          '-filter_complex',
          filterComplex,
          '-map',
          '[vout]',
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '22',
          '-t',
          String(totalOutDur),
          '-movflags',
          '+faststart',
          outPath,
        ],
        { timeout: 60000 },
      );

      pendingAsset = id;
      for (const filename of [
        outFilename,
        ...frameUrls.map((v) => path.basename(v)),
      ]) {
        await saveMedia(
          id,
          filename,
          fs.readFileSync(path.join(GENERATED_DIR, filename)),
        );
      }

      const record = {
        id,
        type: 'video',
        prompt,
        style,
        aspectRatio,
        assetUrl: `/api/studio/file/${outFilename}`,
        thumbnailUrl: frameUrls[0],
        code: '',
        metadata: {
          engine: `${heroRes.engine} + FFmpeg H.264`,
          duration: totalOutDur,
          fps,
          width: vidW,
          height: vidH,
          storyboard: frameUrls,
        },
        createdAt: now,
      };

      await (await workspaceStore()).create('studio', record.id, record);
      return Response.json({ asset: record }, { status: 201 });
    }

    if (mode === 'lab') {
      const { html, engine } = await generateInteractiveLabHtml(prompt, style);
      const record = {
        id,
        type: 'lab',
        prompt,
        style,
        aspectRatio: '16:9',
        assetUrl: '',
        thumbnailUrl: '',
        code: html,
        metadata: { engine },
        createdAt: now,
      };

      await (await workspaceStore()).create('studio', record.id, record);
      return Response.json({ asset: record }, { status: 201 });
    }

    return Response.json({ message: 'Invalid studio mode' }, { status: 400 });
  } catch (err: any) {
    if (pendingAsset)
      await (await workspaceStore())
        .remove('studio', pendingAsset)
        .catch(() => {});
    if (err instanceof ImageGenerationUnavailable)
      return Response.json(
        {
          message:
            'Image generation is temporarily unavailable. Please try again.',
        },
        { status: 503 },
      );
    console.error(
      'Error generating Qknow Studio asset:',
      err instanceof Error ? err.name : 'generation failed',
    );
    return Response.json(
      {
        message:
          'Qknow could not finish generating this asset. Please try again.',
      },
      { status: 500 },
    );
  } finally {
    fs.rmSync(GENERATED_DIR, { recursive: true, force: true });
  }
};

export const DELETE = async (req: Request) => {
  try {
    const id = new URL(req.url).searchParams.get('id');
    if (!id) {
      return Response.json(
        { message: 'Asset id is required' },
        { status: 400 },
      );
    }
    await (await workspaceStore()).remove('studio', id);
    return Response.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error('Error deleting studio asset:', err);
    return Response.json(
      { message: 'Failed to delete asset' },
      { status: 500 },
    );
  }
};

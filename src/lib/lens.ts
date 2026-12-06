import { evaluate } from 'mathjs';

export type LensMode =
  | 'translate'
  | 'search'
  | 'text'
  | 'math'
  | 'shopping'
  | 'code'
  | 'colors';

export type LensLanguage = {
  code: string;
  name: string;
  nativeName: string;
  speechTag: string;
};

export const LENS_LANGUAGES: LensLanguage[] = [
  { code: 'en', name: 'English', nativeName: 'English', speechTag: 'en-US' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', speechTag: 'hi-IN' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', speechTag: 'es-ES' },
  { code: 'fr', name: 'French', nativeName: 'Français', speechTag: 'fr-FR' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', speechTag: 'de-DE' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', speechTag: 'ja-JP' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', speechTag: 'ko-KR' },
  { code: 'zh-CN', name: 'Chinese (Simplified)', nativeName: '简体中文', speechTag: 'zh-CN' },
  { code: 'zh-TW', name: 'Chinese (Traditional)', nativeName: '繁體中文', speechTag: 'zh-TW' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', speechTag: 'ar-SA' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', speechTag: 'pt-BR' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', speechTag: 'ru-RU' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', speechTag: 'it-IT' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', speechTag: 'bn-IN' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', speechTag: 'ta-IN' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', speechTag: 'te-IN' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', speechTag: 'mr-IN' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', speechTag: 'gu-IN' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', speechTag: 'ur-PK' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', speechTag: 'tr-TR' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', speechTag: 'vi-VN' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', speechTag: 'th-TH' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', speechTag: 'id-ID' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', speechTag: 'nl-NL' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', speechTag: 'pl-PL' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska', speechTag: 'sv-SE' },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', speechTag: 'uk-UA' },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά', speechTag: 'el-GR' },
  { code: 'he', name: 'Hebrew', nativeName: 'עברית', speechTag: 'he-IL' },
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', speechTag: 'fa-IR' },
  { code: 'ms', name: 'Malay', nativeName: 'Bahasa Melayu', speechTag: 'ms-MY' },
  { code: 'tl', name: 'Filipino', nativeName: 'Filipino', speechTag: 'fil-PH' },
];

export type LensEntity = {
  kind: 'url' | 'email' | 'phone' | 'price' | 'vin' | 'barcode' | 'date';
  label: string;
  value: string;
  actionHref?: string;
};

export function extractEntitiesFromText(text: string): LensEntity[] {
  const entities: LensEntity[] = [];
  const seen = new Set<string>();
  const add = (e: LensEntity) => {
    const key = `${e.kind}:${e.value.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    entities.push(e);
  };

  for (const m of text.matchAll(/\bhttps?:\/\/[^\s<>"')]+/gi)) {
    const val = m[0].replace(/[.,;:!?]+$/, '');
    add({ kind: 'url', label: 'Link', value: val, actionHref: val });
  }
  for (const m of text.matchAll(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi)) {
    add({
      kind: 'email',
      label: 'Email',
      value: m[0],
      actionHref: `mailto:${m[0]}`,
    });
  }
  for (const m of text.matchAll(/(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]\d{3,4}[\s.-]\d{3,4}\b/g)) {
    const clean = m[0].trim();
    if (clean.replace(/\D/g, '').length >= 10) {
      add({
        kind: 'phone',
        label: 'Phone',
        value: clean,
        actionHref: `tel:${clean.replace(/[^\d+]/g, '')}`,
      });
    }
  }
  for (const m of text.matchAll(/(?:[$€£¥₹])\s?\d[\d,]*(?:\.\d{1,2})?/g)) {
    add({ kind: 'price', label: 'Price', value: m[0].trim() });
  }
  for (const m of text.matchAll(/\b[A-HJ-NPR-Z0-9]{17}\b/g)) {
    if (/[A-Z]/.test(m[0]) && /\d/.test(m[0])) {
      add({
        kind: 'vin',
        label: 'Vehicle VIN',
        value: m[0],
        actionHref: `/sectors/automotive?tool=vin-decoder&vin=${encodeURIComponent(m[0])}`,
      });
    }
  }
  for (const m of text.matchAll(/\b(?:97[89][-\s]?\d{1,5}[-\s]?\d{1,7}[-\s]?\d{1,7}[-\s]?\d|\d{12,13})\b/g)) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length === 12 || digits.length === 13) {
      add({
        kind: 'barcode',
        label: digits.startsWith('978') || digits.startsWith('979') ? 'ISBN' : 'Barcode',
        value: digits,
      });
    }
  }
  return entities.slice(0, 12);
}

export type LocalMathResult = {
  expression: string;
  normalized: string;
  result: string;
};

export function trySolveMathExpression(raw: string): LocalMathResult | null {
  const lines = raw
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 3 && l.length <= 120);

  for (const line of lines) {
    // Strip trailing "= ?" or "="
    const candidate = line.replace(/=\s*\??\s*$/, '').trim();
    if (!/\d/.test(candidate)) continue;
    if (!/[+\-*/×÷^√=()]|\b(?:sqrt|sin|cos|tan|log|ln|abs)\b/i.test(candidate)) {
      continue;
    }

    const normalized = candidate
      .replace(/[×xX](?=\s*[\d(])/g, '*')
      .replace(/÷/g, '/')
      .replace(/[−–—]/g, '-')
      .replace(/√\s*\(([^)]+)\)/g, 'sqrt($1)')
      .replace(/√\s*(\d+(?:\.\d+)?)/g, 'sqrt($1)')
      .replace(/(\d)\s*\(/g, '$1*(')
      .replace(/\)\s*(\d)/g, ')*$1')
      .replace(/π/g, 'pi');

    // Only allow safe mathematical characters & functions
    if (!/^[0-9+\-*/^().,\s]+$|^(?:[0-9+\-*/^().,\s]|sqrt|sin|cos|tan|log|abs|pi|e)+$/i.test(normalized)) {
      continue;
    }

    try {
      const value = evaluate(normalized);
      if (typeof value === 'number' && Number.isFinite(value)) {
        const formatted = Number.isInteger(value)
          ? String(value)
          : String(Number(value.toPrecision(10)));
        return {
          expression: candidate,
          normalized,
          result: formatted,
        };
      }
    } catch {
      // try next line
    }
  }
  return null;
}

export type CodeDetection = {
  language: string;
  hasError: boolean;
  errorHeadline: string;
};

export function detectCodeOrError(text: string): CodeDetection {
  const errorMatch = text.match(
    /(?:TypeError|ReferenceError|SyntaxError|RangeError|ValueError|KeyError|ImportError|AttributeError|RuntimeError|NullPointerException|Segmentation fault|ERR_[A-Z0-9_]+|HTTP\s+[45]\d{2}|Error:\s+[^\n]{4,100})/i,
  );
  let language = 'Code / Terminal';
  if (/\b(import\s+.*from\s+['"]|const\s+\w+\s*=|interface\s+\w+|=>\s*\{)/m.test(text))
    language = 'TypeScript / JavaScript';
  else if (/\b(def\s+\w+\(|Traceback \(most recent call last\)|elif\s+|import\s+\w+\n)/m.test(text))
    language = 'Python';
  else if (/\b(fn\s+\w+|let\s+mut\s+|impl\s+\w+|println!)/m.test(text))
    language = 'Rust';
  else if (/\b(func\s+\w+|package\s+\w+|fmt\.Print)/m.test(text))
    language = 'Go';
  else if (/\b(SELECT\s+.+\s+FROM\s+|CREATE\s+TABLE|WHERE\s+)/i.test(text))
    language = 'SQL';
  else if (/<\/?(?:div|span|section|button|html|head|body)\b/i.test(text))
    language = 'HTML / JSX';

  return {
    language,
    hasError: Boolean(errorMatch),
    errorHeadline: errorMatch ? errorMatch[0].trim().slice(0, 120) : '',
  };
}

export type ColorSwatch = {
  hex: string;
  rgb: string;
  hsl: string;
  ratio: number;
  textOnColor: '#111111' | '#ffffff';
};

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function rgbToHsl(r: number, g: number, b: number): string {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}

export function readableTextOnRgb(r: number, g: number, b: number): '#111111' | '#ffffff' {
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 145 ? '#111111' : '#ffffff';
}

export function buildLensSearchPrompt({
  mode,
  subject,
  extractedText,
  translatedText,
  targetLang,
  barcode,
}: {
  mode: LensMode;
  subject?: string;
  extractedText?: string;
  translatedText?: string;
  targetLang?: string;
  barcode?: string;
}): string {
  const snippet = (extractedText || '').trim().slice(0, 900);
  const subj = (subject || '').trim();
  if (mode === 'math') {
    return `Solve this math or homework problem step by step, verify the final answer, and explain the underlying rule:\n\n${snippet || subj}`;
  }
  if (mode === 'shopping') {
    const target = [subj, barcode ? `Barcode/Code: ${barcode}` : '', snippet.slice(0, 300)]
      .filter(Boolean)
      .join(' — ');
    return `Compare prices, specifications, official reviews, and any active safety recalls for this product: ${target}`;
  }
  if (mode === 'code') {
    return `Analyze this code or terminal error captured via Qknows Lens. Explain what it does, diagnose any bugs or root causes, and provide a clean fix:\n\n\`\`\`\n${snippet || subj}\n\`\`\``;
  }
  if (mode === 'translate') {
    const langName =
      LENS_LANGUAGES.find((l) => l.code === targetLang)?.name || targetLang || 'English';
    return `Provide a nuanced translation into ${langName} with cultural context and key term explanations for this captured text:\n\nOriginal:\n${snippet}\n${translatedText ? `\nInitial translation:\n${translatedText.slice(0, 600)}` : ''}`;
  }
  if (subj && snippet) {
    return `Identify and research "${subj}" in depth using primary sources. Captured context from image: ${snippet.slice(0, 450)}`;
  }
  return `Research and explain everything important about what was captured in this image using verified primary sources:\n\n${subj || snippet}`;
}

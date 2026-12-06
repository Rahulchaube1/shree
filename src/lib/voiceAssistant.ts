import type { OrbState } from 'thinking-orbs';

export type VoiceCallPhase =
  | 'idle'
  | 'listening'
  | 'searching'
  | 'composing'
  | 'speaking'
  | 'error';

export type VoicePersonaId = 'aria' | 'maya' | 'luna';

export interface VoicePersona {
  id: VoicePersonaId;
  name: string;
  tagline: string;
  pitch: number;
  rate: number;
  preferredNames: string[];
}

export const VOICE_PERSONAS: VoicePersona[] = [
  {
    id: 'aria',
    name: 'Aria',
    tagline: 'Sweet & Warm',
    pitch: 1.14,
    rate: 1.02,
    preferredNames: [
      'microsoft aria online',
      'aria',
      'ava (premium)',
      'samantha (enhanced)',
      'google us english',
      'samantha',
      'microsoft jenny online',
      'jenny',
      'siri voice 4',
    ],
  },
  {
    id: 'maya',
    name: 'Maya',
    tagline: 'Bright & Cheerful',
    pitch: 1.2,
    rate: 1.07,
    preferredNames: [
      'microsoft ana online',
      'microsoft emma online',
      'google uk english female',
      'zoe (premium)',
      'nicky',
      'victoria',
      'karen',
      'tessa',
      'hazel',
    ],
  },
  {
    id: 'luna',
    name: 'Luna',
    tagline: 'Soft & Calm',
    pitch: 1.07,
    rate: 0.96,
    preferredNames: [
      'microsoft ava online',
      'microsoft sonia online',
      'serena',
      'moira',
      'fiona',
      'allison',
      'susan',
      'zira',
      'catherine',
    ],
  },
];

const FEMALE_VOICE_KEYWORDS = [
  'aria',
  'jenny',
  'emma',
  'ava',
  'ana',
  'sonia',
  'samantha',
  'victoria',
  'karen',
  'moira',
  'tessa',
  'fiona',
  'serena',
  'zira',
  'hazel',
  'susan',
  'catherine',
  'allison',
  'zoe',
  'nicky',
  'shelley',
  'sandy',
  'female',
  'google us english',
  'google uk english female',
  'siri voice 4',
  'siri voice 1',
  'veena',
  'lekha',
  'heera',
  'priya',
  'neerja',
  'swara',
  'natasha',
  'clara',
  'libby',
  'maisie',
];

const MALE_VOICE_KEYWORDS = [
  'david',
  'mark',
  'daniel',
  'alex',
  'fred',
  'george',
  'guy',
  'ryan',
  'christopher',
  'eric',
  'roger',
  'steffan',
  'aaron',
  'albert',
  'arthur',
  'gordon',
  'ralph',
  'bruce',
  'junior',
  'male',
  'google uk english male',
  'rishi',
  'prabhat',
  'madhur',
  'william',
  'thomas',
  'oliver',
  'james',
  'reed',
  'eddy',
  'rocko',
  'grandpa',
];

export interface MinimalVoice {
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
}

export function scoreFemaleVoice(
  voice: MinimalVoice,
  persona: VoicePersona,
  langPrefix = 'en',
): number {
  const name = (voice.name || '').toLowerCase();
  const lang = (voice.lang || '').toLowerCase();
  let score = 0;

  if (lang.startsWith(langPrefix.toLowerCase())) {
    score += 40;
  } else if (lang.startsWith('en')) {
    score += 20;
  } else {
    score -= 25;
  }

  // Exact persona preference boost
  const prefIdx = persona.preferredNames.findIndex((p) => name.includes(p));
  if (prefIdx !== -1) {
    score += 120 - prefIdx * 6;
  }

  // Natural / Neural / Enhanced / Premium quality boost
  if (/(natural|neural|online|premium|enhanced)/i.test(name)) {
    score += 38;
  }

  // Female voice name boost
  if (FEMALE_VOICE_KEYWORDS.some((kw) => name.includes(kw))) {
    score += 55;
  }

  // Strongly penalize clearly male voices
  if (MALE_VOICE_KEYWORDS.some((kw) => kw === 'male' ? /\bmale\b/.test(name) : name.includes(kw))) {
    score -= 140;
  }

  // Slight preference for US/UK/AU/IN English clarity
  if (/^en[-_](us|gb|au|in|ca)/i.test(lang)) {
    score += 12;
  }

  return score;
}

export function pickCuteFemaleVoice<T extends MinimalVoice>(
  voices: T[],
  personaId: VoicePersonaId = 'aria',
  langPrefix = 'en',
): T | null {
  if (!voices.length) return null;
  const persona =
    VOICE_PERSONAS.find((p) => p.id === personaId) || VOICE_PERSONAS[0];
  let best: T | null = null;
  let bestScore = -Infinity;
  const language = langPrefix.toLowerCase().split(/[-_]/)[0];
  for (const voice of voices) {
    if (voice.lang.toLowerCase().split(/[-_]/)[0] !== language) continue;
    const s = scoreFemaleVoice(voice, persona, langPrefix);
    if (s > bestScore) {
      bestScore = s;
      best = voice;
    }
  }
  return best;
}

export function orbStateForCallPhase(phase: VoiceCallPhase): OrbState {
  switch (phase) {
    case 'listening':
      return 'listening';
    case 'searching':
      return 'searching';
    case 'composing':
      return 'composing';
    case 'speaking':
      return 'shaping';
    case 'error':
      return 'solving';
    default:
      return 'working';
  }
}

export function cleanTextForSpeech(markdown: string): string {
  if (!markdown) return '';
  return markdown
    // Remove fenced code blocks completely (summarize as spoken cue)
    .replace(/```[\s\S]*?```/g, ' Here is the code snippet shown on screen. ')
    // Remove inline code backticks while keeping the word
    .replace(/`([^`]+)`/g, '$1')
    // Replace markdown links [label](url) with just label
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|\/)[^)]+\)/g, '$1')
    // Remove bare citation brackets like [1], [2, 3], [1][2]
    .replace(/\[\s*\d+(?:\s*,\s*\d+)*\s*\]/g, '')
    // Remove raw URLs
    .replace(/https?:\/\/\S+/g, '')
    // Convert markdown headings & list bullets to natural pauses
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    // Remove table separator rows and pipe borders
    .replace(/^\|?[\s:-]+\|[\s|:-]+$/gm, '')
    .replace(/\|/g, ', ')
    // Strip bold/italic/strikethrough/blockquote markers
    .replace(/(\*\*|__|~~|\*|_)/g, '')
    .replace(/^>\s*/gm, '')
    // Collapse whitespace & repeated punctuation
    .replace(/\n{2,}/g, '. ')
    .replace(/\n+/g, ' ')
    .replace(/\.\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function splitIntoCaptionSentences(
  text: string,
  maxCharsPerChunk = 175,
): string[] {
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return [];

  const rawSentences = cleaned
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const sentence of rawSentences) {
    if (sentence.length <= maxCharsPerChunk) {
      chunks.push(sentence);
      continue;
    }
    // Split long sentences softly on commas / semicolons / colons
    const clauses = sentence.split(/(?<=[,;:])\s+/);
    let current = '';
    for (const clause of clauses) {
      if (!current) {
        current = clause;
      } else if (current.length + 1 + clause.length <= maxCharsPerChunk) {
        current += ' ' + clause;
      } else {
        chunks.push(current.trim());
        current = clause;
      }
    }
    if (current.trim()) chunks.push(current.trim());
  }

  return chunks;
}

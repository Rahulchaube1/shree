'use client';

/* eslint-disable @next/next/no-img-element */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  AudioLines,
  Captions,
  Check,
  ExternalLink,
  FileText,
  MessageSquareText,
  Mic,
  MicOff,
  PhoneOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ThinkingOrb } from '@/components/ui/thinking-orbs';
import { QknowMark } from './PerplexityLogo';
import { useChat } from '@/lib/hooks/useChat';
import {
  cleanTextForSpeech,
  orbStateForCallPhase,
  pickCuteFemaleVoice,
  splitIntoCaptionSentences,
  VOICE_PERSONAS,
  type VoiceCallPhase,
  type VoicePersonaId,
} from '@/lib/voiceAssistant';

interface VoiceSource {
  title: string;
  url: string;
}

interface VoiceTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  spokenText?: string;
  sources?: VoiceSource[];
  timestamp: string;
}

function formatCallDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function QknowsVoiceAssistant({
  open,
  onClose,
  onSendToMainChat,
}: {
  open: boolean;
  onClose: () => void;
  onSendToMainChat: (prompt: string) => void;
}) {
  const {
    chatId,
    files,
    fileIds,
    sources,
    chatModelProvider,
    embeddingModelProvider,
    optimizationMode,
    incognito,
  } = useChat();

  const [phase, setPhase] = useState<VoiceCallPhase>('idle');
  const [personaId, setPersonaId] = useState<VoicePersonaId>('aria');
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [continuousCall, setContinuousCall] = useState(true);
  const [muted, setMuted] = useState(false);
  const [showTranscriptMobile, setShowTranscriptMobile] = useState(false);

  const [liveUserTranscript, setLiveUserTranscript] = useState('');
  const [captionSentences, setCaptionSentences] = useState<string[]>([]);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState(0);
  const [statusLabel, setStatusLabel] = useState('Ready to talk');
  const [errorMsg, setErrorMsg] = useState('');
  const [voiceNameUsed, setVoiceNameUsed] = useState('');
  const [callSeconds, setCallSeconds] = useState(0);
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [typedFallback, setTypedFallback] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);

  const recognitionRef = useRef<any>(null);
  const abortRef = useRef<AbortController | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const speakSessionRef = useRef(0);
  const historyRef = useRef<[string, string][]>([]);
  const callChatIdRef = useRef<string>('');
  const mountedRef = useRef(true);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const continuousRef = useRef(continuousCall);
  const mutedRef = useRef(muted);
  const personaRef = useRef(personaId);
  const openRef = useRef(open);

  useEffect(() => {
    continuousRef.current = continuousCall;
  }, [continuousCall]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  useEffect(() => {
    personaRef.current = personaId;
  }, [personaId]);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const stopSpeaking = useCallback(() => {
    speakSessionRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
  }, []);

  const stopAll = useCallback(() => {
    stopListening();
    stopSpeaking();
    abortRef.current?.abort();
    abortRef.current = null;
  }, [stopListening, stopSpeaking]);

  // Load browser speech synthesis voices & detect SpeechRecognition support
  useEffect(() => {
    mountedRef.current = true;
    if (typeof window === 'undefined') return;

    setSpeechSupported(
      Boolean(
        (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition,
      ),
    );

    const refreshVoices = () => {
      if (!('speechSynthesis' in window)) return;
      const list = window.speechSynthesis.getVoices();
      if (list.length) {
        voicesRef.current = list;
        const chosen = pickCuteFemaleVoice(list, personaRef.current, 'en');
        if (chosen) setVoiceNameUsed(chosen.name);
      }
    };

    refreshVoices();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }

    return () => {
      mountedRef.current = false;
      stopAll();
    };
  }, [stopAll]);

  // Update displayed female voice name when persona changes
  useEffect(() => {
    if (!voicesRef.current.length) return;
    const chosen = pickCuteFemaleVoice(voicesRef.current, personaId, 'en');
    if (chosen) setVoiceNameUsed(chosen.name);
  }, [personaId]);

  // Call timer + body scroll lock + Escape key while open
  useEffect(() => {
    if (!open) {
      stopAll();
      setPhase('idle');
      setLiveUserTranscript('');
      setErrorMsg('');
      return;
    }

    callChatIdRef.current = chatId || crypto.randomUUID();
    setCallSeconds(0);
    setStatusLabel('Tap the mic or start talking');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopAll();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.clearInterval(timer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      stopAll();
    };
  }, [open, chatId, onClose, stopAll]);

  // Auto-scroll transcript list
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns, captionSentences, activeSentenceIdx]);

  // Speak sentences sequentially with cute female voice + real-time synced captions
  const speakAnswer = useCallback(
    (fullText: string, onDone?: () => void) => {
      stopSpeaking();
      const sentences = splitIntoCaptionSentences(fullText);
      setCaptionSentences(sentences);
      setActiveSentenceIdx(0);

      if (!sentences.length) {
        setPhase('idle');
        setStatusLabel('Ready to talk');
        onDone?.();
        return;
      }

      if (
        mutedRef.current ||
        typeof window === 'undefined' ||
        !('speechSynthesis' in window)
      ) {
        // Silent caption playback when muted
        setPhase('speaking');
        setStatusLabel('Captions (Muted)');
        const mySession = speakSessionRef.current;
        let idx = 0;
        const step = () => {
          if (!mountedRef.current || speakSessionRef.current !== mySession) return;
          setActiveSentenceIdx(idx);
          idx += 1;
          if (idx < sentences.length) {
            window.setTimeout(step, 2600);
          } else {
            window.setTimeout(() => {
              if (!mountedRef.current || speakSessionRef.current !== mySession) return;
              setPhase('idle');
              setStatusLabel('Ready to talk');
              onDone?.();
            }, 2200);
          }
        };
        step();
        return;
      }

      const mySession = speakSessionRef.current;
      const persona =
        VOICE_PERSONAS.find((p) => p.id === personaRef.current) ||
        VOICE_PERSONAS[0];
      const availableVoices =
        voicesRef.current.length > 0
          ? voicesRef.current
          : window.speechSynthesis.getVoices();
      const femaleVoice = pickCuteFemaleVoice(availableVoices, persona.id, 'en');
      if (femaleVoice) setVoiceNameUsed(femaleVoice.name);

      setPhase('speaking');
      setStatusLabel(`${persona.name} is speaking…`);

      const speakNext = (idx: number) => {
        if (!mountedRef.current || !openRef.current || speakSessionRef.current !== mySession) {
          return;
        }
        if (idx >= sentences.length) {
          setPhase('idle');
          setStatusLabel('Ready to talk');
          onDone?.();
          return;
        }

        setActiveSentenceIdx(idx);
        const utter = new SpeechSynthesisUtterance(sentences[idx]);
        if (femaleVoice) {
          utter.voice = femaleVoice;
          utter.lang = femaleVoice.lang || 'en-US';
        } else {
          utter.lang = 'en-US';
        }
        utter.pitch = persona.pitch;
        utter.rate = persona.rate;
        utter.volume = 1;

        utter.onend = () => {
          if (speakSessionRef.current !== mySession) return;
          speakNext(idx + 1);
        };
        utter.onerror = () => {
          if (speakSessionRef.current !== mySession) return;
          // Advance cleanly if one utterance fails
          speakNext(idx + 1);
        };

        try {
          window.speechSynthesis.speak(utter);
        } catch {
          setPhase('idle');
          onDone?.();
        }
      };

      speakNext(0);
    },
    [stopSpeaking],
  );

  // Forward declaration ref so continuous call can re-trigger startListening cleanly
  const startListeningRef = useRef<() => void>(() => undefined);

  // Ask Qknows /api/chat (grounded in live web + any attached PDFs/photos/files!)
  const askVoiceQuestion = useCallback(
    async (question: string) => {
      const prompt = question.trim();
      if (!prompt) return;

      stopListening();
      stopSpeaking();
      abortRef.current?.abort();

      setErrorMsg('');
      setLiveUserTranscript(prompt);
      setCaptionSentences([]);
      setActiveSentenceIdx(0);
      setPhase('searching');
      setStatusLabel(
        fileIds.length
          ? `Checking ${fileIds.length} attached file${fileIds.length > 1 ? 's' : ''} & searching…`
          : 'Searching Qknows…',
      );

      const userTurn: VoiceTurn = {
        id: crypto.randomUUID(),
        role: 'user',
        text: prompt,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setTurns((prev) => [...prev, userTurn]);

      const controller = new AbortController();
      abortRef.current = controller;

      const persona =
        VOICE_PERSONAS.find((p) => p.id === personaRef.current) ||
        VOICE_PERSONAS[0];
      const voiceSystemPrompt = `You are ${persona.name}, the friendly, warm, intelligent female voice assistant inside Qknows by EverestQ. Respond naturally as if speaking in a real-time voice call: clear, warm, helpful, well-structured, and conversational (2 to 5 crisp sentences for quick questions, or clear concise key points for deeper topics). Avoid raw URLs, markdown tables, or noisy formatting symbols when answering by voice.`;

      const messageId = crypto.randomUUID();
      const conversationId = callChatIdRef.current || crypto.randomUUID();

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            content: prompt,
            message: {
              messageId,
              chatId: conversationId,
              content: prompt,
            },
            chatId: conversationId,
            files: fileIds,
            sources: sources.length ? sources : ['web'],
            optimizationMode: optimizationMode || 'balanced',
            incognito: true,
            history: historyRef.current.slice(-10),
            chatModel: chatModelProvider?.key
              ? {
                  key: chatModelProvider.key,
                  providerId: chatModelProvider.providerId,
                }
              : undefined,
            embeddingModel: embeddingModelProvider?.key
              ? {
                  key: embeddingModelProvider.key,
                  providerId: embeddingModelProvider.providerId,
                }
              : undefined,
            systemInstructions: voiceSystemPrompt,
          }),
        });

        if (!res.ok || !res.body) {
          throw new Error('Could not reach Qknows voice service. Please try again.');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        const textBlocks = new Map<string, string>();
        let collectedSources: VoiceSource[] = [];
        let receivedText = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              const evt = JSON.parse(trimmed);
              if (evt.type === 'error') {
                throw new Error(evt.data || 'Voice answer error.');
              }
              if (evt.type === 'researchComplete' && !receivedText) {
                setPhase('composing');
                setStatusLabel('Thinking….');
              }
              if (evt.type === 'block' && evt.block) {
                if (evt.block.type === 'source' && Array.isArray(evt.block.data)) {
                  collectedSources = evt.block.data
                    .map((s: any) => ({
                      title: s?.metadata?.title || s?.title || s?.metadata?.url || 'Source',
                      url: s?.metadata?.url || s?.url || '',
                    }))
                    .filter((s: VoiceSource) => /^https?:\/\//i.test(s.url))
                    .slice(0, 6);
                }
                if (evt.block.type === 'text') {
                  receivedText = true;
                  setPhase('composing');
                  setStatusLabel('Composing answer…');
                  textBlocks.set(evt.block.id, String(evt.block.data || ''));
                  const preview = cleanTextForSpeech(
                    [...textBlocks.values()].join('\n'),
                  );
                  if (preview) {
                    setCaptionSentences(splitIntoCaptionSentences(preview));
                    setActiveSentenceIdx(0);
                  }
                }
              }
              if (evt.type === 'updateBlock' && textBlocks.has(evt.blockId)) {
                for (const op of evt.patch || []) {
                  if (op.path === '/data' && op.op === 'replace') {
                    textBlocks.set(evt.blockId, String(op.value || ''));
                  }
                }
                const preview = cleanTextForSpeech(
                  [...textBlocks.values()].join('\n'),
                );
                if (preview) {
                  setCaptionSentences(splitIntoCaptionSentences(preview));
                }
              }
            } catch (err) {
              if (err instanceof Error && err.message.includes('Voice answer')) {
                throw err;
              }
            }
          }
        }

        const rawAnswer = [...textBlocks.values()].join('\n').trim();
        const finalAnswer =
          rawAnswer ||
          'I heard you clearly, but I could not generate a complete answer right now. Please ask again!';
        const spokenClean = cleanTextForSpeech(finalAnswer);

        historyRef.current = [
          ...historyRef.current.slice(-10),
          ['human', prompt],
          ['assistant', finalAnswer],
        ];

        const assistantTurn: VoiceTurn = {
          id: crypto.randomUUID(),
          role: 'assistant',
          text: finalAnswer,
          spokenText: spokenClean,
          sources: collectedSources,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        };
        setTurns((prev) => [...prev, assistantTurn]);

        speakAnswer(finalAnswer, () => {
          if (continuousRef.current && openRef.current && mountedRef.current) {
            window.setTimeout(() => {
              if (continuousRef.current && openRef.current && mountedRef.current) {
                startListeningRef.current();
              }
            }, 450);
          }
        });
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        const msg =
          err instanceof Error ? err.message : 'Something went wrong during the voice call.';
        setErrorMsg(msg);
        setPhase('error');
        setStatusLabel('Connection issue — tap mic to retry');
      }
    },
    [
      chatModelProvider,
      embeddingModelProvider,
      fileIds,
      optimizationMode,
      sources,
      speakAnswer,
      stopListening,
      stopSpeaking,
      incognito,
    ],
  );

  const startListening = useCallback(() => {
    stopSpeaking();
    stopListening();
    setErrorMsg('');

    const Speech =
      typeof window !== 'undefined' &&
      ((window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition);

    if (!Speech) {
      setSpeechSupported(false);
      setErrorMsg(
        'Your browser does not support live microphone recognition. Type below and I will still answer in voice with captions!',
      );
      setPhase('idle');
      return;
    }

    try {
      const rec = new Speech();
      recognitionRef.current = rec;
      rec.lang = document.documentElement.lang || navigator.language || 'en-US';
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      let finalCaptured = '';

      rec.onstart = () => {
        if (!mountedRef.current) return;
        setLiveUserTranscript('');
        setPhase('listening');
        setStatusLabel('Listening… speak naturally');
      };

      rec.onresult = (event: any) => {
        if (!mountedRef.current) return;
        let interim = '';
        let finals = '';
        for (let i = 0; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) finals += chunk + ' ';
          else interim += chunk;
        }
        const combined = (finals + interim).trim();
        finalCaptured = combined;
        setLiveUserTranscript(combined);
      };

      rec.onerror = (event: { error: string }) => {
        if (!mountedRef.current) return;
        if (event.error === 'aborted') return;
        if (event.error === 'no-speech') {
          setPhase('idle');
          setStatusLabel('Didn’t catch that — tap mic to talk');
          return;
        }
        setErrorMsg(
          event.error === 'not-allowed'
            ? 'Microphone permission denied. Allow microphone access or type your question below.'
            : 'Voice listening stopped. Tap the mic to try again.',
        );
        setPhase('idle');
        setStatusLabel('Ready to talk');
      };

      rec.onend = () => {
        if (!mountedRef.current) return;
        recognitionRef.current = null;
        if (finalCaptured.trim()) {
          void askVoiceQuestion(finalCaptured.trim());
        } else {
          setPhase((prev) => (prev === 'listening' ? 'idle' : prev));
          setStatusLabel((prev) =>
            prev.startsWith('Listening') ? 'Tap the mic to speak' : prev,
          );
        }
      };

      rec.start();
    } catch {
      setErrorMsg('Could not start microphone. Type below to talk with voice replies.');
      setPhase('idle');
    }
  }, [askVoiceQuestion, stopListening, stopSpeaking]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  if (!open) return null;

  const orbState = orbStateForCallPhase(phase);
  const currentPersona =
    VOICE_PERSONAS.find((p) => p.id === personaId) || VOICE_PERSONAS[0];
  const lastAssistantTurn = [...turns]
    .reverse()
    .find((t) => t.role === 'assistant');

  const activeCaption = captionSentences[activeSentenceIdx] || '';
  const prevCaption =
    activeSentenceIdx > 0 ? captionSentences[activeSentenceIdx - 1] : '';

  const handlePrimaryOrbOrMic = () => {
    if (phase === 'listening') {
      recognitionRef.current?.stop();
      return;
    }
    if (phase === 'speaking' || phase === 'searching' || phase === 'composing') {
      // Interrupt / barge-in smoothly and listen immediately
      stopAll();
      startListening();
      return;
    }
    startListening();
  };

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = typedFallback.trim();
    if (!q) return;
    setTypedFallback('');
    void askVoiceQuestion(q);
  };

  const overlay = (
    <div
      className="q-voice-overlay"
      data-phase={phase}
      data-transcript-open={showTranscriptMobile ? 'true' : 'false'}
      role="dialog"
      aria-modal="true"
      aria-label="Qknows Voice Assistant Call"
    >
      <div className="q-voice-shell">
        {/* Top Bar: Safe-area aligned across Phone, Tablet, Laptop, Desktop */}
        <header className="q-voice-header">
          <div className="q-voice-brand-group">
            <button
              type="button"
              className="q-voice-icon-btn"
              aria-label="Exit voice call"
              title="Close Voice Call (Esc)"
              onClick={() => {
                stopAll();
                onClose();
              }}
            >
              <ArrowLeft size={18} className="q-voice-mobile-only" />
              <X size={18} className="q-voice-desktop-only" />
            </button>
            <div className="q-voice-brand">
              <span className="q-voice-brand-mark">
                <QknowMark size={20} />
              </span>
              <div className="q-voice-brand-text">
                <h2>
                  <span className="q-voice-word-q">Qknows</span>
                  <span className="q-voice-word-v">Voice</span>
                </h2>
                <p>
                  <span className="q-voice-live-dot" />
                  {currentPersona.name} · {currentPersona.tagline} ·{' '}
                  {formatCallDuration(callSeconds)}
                </p>
              </div>
            </div>
          </div>

          <div className="q-voice-head-right">
            {files.length > 0 && (
              <span
                className="q-voice-files-pill"
                title={`${files.length} attached file(s) available in this voice call`}
              >
                <FileText size={13} />
                <span>
                  {files.length} file{files.length > 1 ? 's' : ''}
                </span>
              </span>
            )}

            {/* Persona Selector */}
            <div className="q-voice-persona-pills" role="group" aria-label="Female voice persona">
              {VOICE_PERSONAS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={personaId === p.id ? 'q-voice-persona-active' : ''}
                  onClick={() => setPersonaId(p.id)}
                  title={`${p.name} — ${p.tagline}`}
                >
                  {p.name}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`q-voice-icon-btn q-voice-mobile-only ${showTranscriptMobile ? 'q-voice-icon-btn-active' : ''}`}
              aria-label="Toggle call transcript"
              title="Call transcript"
              onClick={() => setShowTranscriptMobile((v) => !v)}
            >
              <MessageSquareText size={16} />
            </button>
          </div>
        </header>

        {/* Main Responsive Workspace: Center Orb + Live Captions (Left/Full) & Transcript Drawer (Right on Desktop/Laptop) */}
        <div className="q-voice-body">
          {/* Center Voice Call Stage */}
          <main className="q-voice-stage">
            {/* Ambient Aura + ThinkingOrb Interactive Status Pill */}
            <div className="q-voice-hero">
              <button
                type="button"
                className="q-voice-orb-trigger"
                onClick={handlePrimaryOrbOrMic}
                aria-label={
                  phase === 'listening'
                    ? 'Stop listening'
                    : phase === 'speaking'
                      ? 'Interrupt and speak'
                      : 'Tap to speak to Qknows Voice'
                }
              >
                <span className="q-voice-orb-aura" aria-hidden="true" />
                <div className="q-voice-orb-pill">
                  <span className="q-voice-orb-canvas [&_canvas]:!size-14">
                    <ThinkingOrb state={orbState} size={64} theme="dark" />
                  </span>
                  <div className="q-voice-orb-meta">
                    <span className="q-voice-orb-status">{statusLabel}</span>
                    <span className="q-voice-orb-sub">
                      {phase === 'listening'
                        ? 'Tap orb when finished'
                        : phase === 'speaking'
                          ? 'Tap orb anytime to interrupt'
                          : voiceNameUsed
                            ? `Voice: ${voiceNameUsed.replace(/Microsoft |Google |Online \(Natural\)/gi, '').trim()}`
                            : `${currentPersona.name} · Tap orb to talk`}
                    </span>
                  </div>
                </div>
              </button>

              {/* Quick Starter Prompts when call just started */}
              {turns.length === 0 && !liveUserTranscript && (
                <div className="q-voice-starters">
                  {[
                    files.length
                      ? `Summarize my ${files.length} attached file${files.length > 1 ? 's' : ''}`
                      : 'What is happening in tech & AI today?',
                    'Explain quantum computing simply',
                    'Give me a 2-minute morning briefing',
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      className="q-voice-starter-pill"
                      onClick={() => void askVoiceQuestion(sample)}
                    >
                      <Sparkles size={12} />
                      {sample}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Live Synchronized Captions Stage */}
            {captionsEnabled && (
              <section className="q-voice-captions" aria-live="polite" aria-label="Live voice captions">
                {liveUserTranscript && (
                  <div className="q-voice-caption-user">
                    <span className="q-voice-caption-tag">You</span>
                    <p>{liveUserTranscript}</p>
                  </div>
                )}

                {activeCaption ? (
                  <div className="q-voice-caption-ai">
                    <div className="q-voice-caption-head">
                      <span className="q-voice-caption-tag q-voice-caption-tag-ai">
                        <AudioLines size={11} />
                        {currentPersona.name} · Live Caption
                      </span>
                      {captionSentences.length > 1 && (
                        <span className="q-voice-caption-progress">
                          {Math.min(activeSentenceIdx + 1, captionSentences.length)} /{' '}
                          {captionSentences.length}
                        </span>
                      )}
                    </div>
                    {prevCaption && (
                      <p className="q-voice-caption-prev">{prevCaption}</p>
                    )}
                    <p className="q-voice-caption-active">{activeCaption}</p>
                    {captionSentences.length > 1 && (
                      <div className="q-voice-caption-bar" aria-hidden="true">
                        <span
                          style={{
                            width: `${((activeSentenceIdx + 1) / captionSentences.length) * 100}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  !liveUserTranscript && (
                    <div className="q-voice-caption-idle">
                      <Captions size={15} />
                      <span>
                        Live captions are ON — ask anything by voice and{' '}
                        {currentPersona.name} will answer aloud with synced captions.
                      </span>
                    </div>
                  )
                )}

                {errorMsg && <p className="q-voice-error">{errorMsg}</p>}
              </section>
            )}

            {/* Quick Type Fallback Input (Always usable even without mic!) */}
            <form className="q-voice-type-bar" onSubmit={handleTypedSubmit}>
              <input
                type="text"
                value={typedFallback}
                onChange={(e) => setTypedFallback(e.target.value)}
                placeholder={
                  speechSupported
                    ? `Or type a question for ${currentPersona.name} to answer in voice…`
                    : `Type anything and ${currentPersona.name} will answer in voice with captions…`
                }
                aria-label="Ask voice assistant by typing"
              />
              <button
                type="submit"
                disabled={!typedFallback.trim() || phase === 'searching' || phase === 'composing'}
                aria-label="Send question to voice assistant"
              >
                <Send size={15} />
              </button>
            </form>
          </main>

          {/* Call Transcript & Cited Sources Panel (Always visible on Laptop/Desktop, toggleable drawer on Phone/Tablet) */}
          <aside className="q-voice-transcript-col" aria-label="Voice call transcript">
            <div className="q-voice-transcript-head">
              <div className="q-voice-transcript-title">
                <MessageSquareText size={15} />
                <strong>Live Call Transcript</strong>
                <span className="q-voice-count">{turns.length}</span>
              </div>
              <button
                type="button"
                className="q-voice-icon-btn q-voice-mobile-only"
                aria-label="Close transcript drawer"
                onClick={() => setShowTranscriptMobile(false)}
              >
                <X size={15} />
              </button>
            </div>

            <div className="q-voice-transcript-list">
              {turns.length === 0 ? (
                <div className="q-voice-transcript-empty">
                  <p>
                    Your voice conversation and live Qknows sources will appear here in real time.
                  </p>
                  {files.length > 0 && (
                    <p>
                      Tip: Ask about your {files.length} attached file
                      {files.length > 1 ? 's' : ''} — {currentPersona.name} can read and explain them aloud!
                    </p>
                  )}
                </div>
              ) : (
                turns.map((turn) => (
                  <div
                    key={turn.id}
                    className={`q-voice-turn q-voice-turn-${turn.role}`}
                  >
                    <div className="q-voice-turn-meta">
                      <strong>
                        {turn.role === 'user' ? 'You' : currentPersona.name}
                      </strong>
                      <span>{turn.timestamp}</span>
                    </div>
                    <p>{turn.spokenText || turn.text}</p>
                    {turn.role === 'assistant' && turn.sources && turn.sources.length > 0 && (
                      <div className="q-voice-turn-sources">
                        {turn.sources.map((src, i) => (
                          <a
                            key={i}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <span>{src.title}</span>
                            <ExternalLink size={10} />
                          </a>
                        ))}
                      </div>
                    )}
                    {turn.role === 'user' && (
                      <button
                        type="button"
                        className="q-voice-open-chat"
                        onClick={() => {
                          stopAll();
                          onClose();
                          onSendToMainChat(turn.text);
                        }}
                      >
                        Open full visual answer in Qknows →
                      </button>
                    )}
                  </div>
                ))
              )}
              <div ref={transcriptEndRef} />
            </div>
          </aside>
        </div>

        {/* Bottom Call Controls Dock (Safe-Area Aligned on Phone, Tablet, Laptop & Desktop) */}
        <footer className="q-voice-dock">
          <div className="q-voice-controls">
            <button
              type="button"
              className={`q-voice-ctrl ${captionsEnabled ? 'q-voice-ctrl-active' : ''}`}
              onClick={() => setCaptionsEnabled((v) => !v)}
              title={captionsEnabled ? 'Hide live captions' : 'Show live captions'}
            >
              <Captions size={18} />
              <span>Captions</span>
            </button>

            <button
              type="button"
              className={`q-voice-ctrl ${continuousCall ? 'q-voice-ctrl-active' : ''}`}
              onClick={() => setContinuousCall((v) => !v)}
              title="Auto-listen after assistant finishes speaking"
            >
              <Check size={17} />
              <span>Auto-talk</span>
            </button>

            {/* Primary Center Mic / Interrupt Button */}
            <button
              type="button"
              className={`q-voice-mic-main ${phase === 'listening' ? 'q-voice-mic-live' : ''}`}
              onClick={handlePrimaryOrbOrMic}
              aria-label={phase === 'listening' ? 'Stop speaking' : 'Start speaking'}
              title={
                phase === 'listening'
                  ? 'Tap to send'
                  : phase === 'speaking'
                    ? 'Tap to interrupt & speak'
                    : 'Tap to speak'
              }
            >
              {phase === 'listening' ? <MicOff size={24} /> : <Mic size={24} />}
            </button>

            <button
              type="button"
              className={`q-voice-ctrl ${muted ? 'q-voice-ctrl-active' : ''}`}
              onClick={() => {
                const next = !muted;
                setMuted(next);
                if (next) stopSpeaking();
              }}
              title={muted ? 'Unmute female voice' : 'Mute voice audio'}
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              <span>{muted ? 'Muted' : 'Audio'}</span>
            </button>

            {lastAssistantTurn ? (
              <button
                type="button"
                className="q-voice-ctrl"
                onClick={() => speakAnswer(lastAssistantTurn.text)}
                title="Replay last answer aloud"
              >
                <RotateCcw size={17} />
                <span>Replay</span>
              </button>
            ) : (
              <button
                type="button"
                className="q-voice-ctrl q-voice-end"
                onClick={() => {
                  stopAll();
                  onClose();
                }}
                title="End voice call"
              >
                <PhoneOff size={18} />
                <span>End</span>
              </button>
            )}

            {lastAssistantTurn && (
              <button
                type="button"
                className="q-voice-ctrl q-voice-end"
                onClick={() => {
                  stopAll();
                  onClose();
                }}
                title="End voice call"
              >
                <PhoneOff size={18} />
                <span>End</span>
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(overlay, document.body);
}

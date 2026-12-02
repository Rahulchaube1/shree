'use client';

import { accountStorage } from '@/lib/account/browser';
import { ArrowRight, EyeOff, Mic, MicOff, Layers, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import TextareaAutosize from 'react-textarea-autosize';
import Sources from './MessageInputActions/Sources';
import Optimization from './MessageInputActions/Optimization';
import Attach from './MessageInputActions/Attach';
import { useChat } from '@/lib/hooks/useChat';
import ModelSelector from './MessageInputActions/ChatModelSelector';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const EmptyChatMessageInput = () => {
  const {
    sendMessage,
    incognito,
    setIncognito,
    activeSpace,
    setActiveSpace,
  } = useChat();
  const [message, setMessage] = useState('');
  const [listening, setListening] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeElement = document.activeElement;
      const isInputFocused =
        activeElement?.tagName === 'INPUT' ||
        activeElement?.tagName === 'TEXTAREA' ||
        activeElement?.hasAttribute('contenteditable');

      if (e.key === '/' && !isInputFocused) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    inputRef.current?.focus();

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const handleToggleVoice = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const SpeechRec =
      typeof window !== 'undefined' &&
      ((window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition);

    if (!SpeechRec) {
      toast.info(
        'Voice input requires a browser supporting Web Speech Recognition (Chrome / Edge / Safari).',
      );
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onstart = () => setListening(true);
      recognition.onend = () => setListening(false);
      recognition.onerror = () => {
        setListening(false);
        toast.error('Microphone permission denied or unavailable.');
      };
      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setMessage(transcript);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      toast.error('Could not start voice recognition.');
    }
  };

  const handleSend = () => {
    if (!message.trim()) return;
    sendMessage(message.trim());
    setMessage('');
  };

  const clearSpace = () => {
    setActiveSpace(null);
    if (typeof window !== 'undefined') {
      accountStorage.removeItem('qknow_active_space');
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleSend();
      }}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLTextAreaElement && !e.nativeEvent.isComposing && e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleSend();
        }
      }}
      className="w-full"
    >
      <div className="flex flex-col bg-white dark:bg-[#303030] px-4 pt-3.5 pb-3 rounded-[16px] w-full border border-light-200 dark:border-[#424242] shadow-[0_2px_12px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.28)] transition-all duration-200 focus-within:border-pplx-teal/65 dark:focus-within:border-pplx-cyan/55 focus-within:ring-2 focus-within:ring-pplx-teal/10 dark:focus-within:ring-pplx-cyan/10">
        {(incognito || activeSpace) && (
          <div className="flex flex-wrap items-center gap-2 mb-2">
            {activeSpace && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-pplx-teal/10 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan border border-pplx-teal/25">
                <Layers size={11} />
                <span>Space: {activeSpace.name}</span>
                <button
                  type="button"
                  onClick={clearSpace}
                  className="hover:opacity-75"
                  aria-label="Clear active space"
                >
                  <X size={11} />
                </button>
              </span>
            )}
            {incognito && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                <EyeOff size={11} />
                <span>Incognito — thread won&apos;t be saved to Library</span>
              </span>
            )}
          </div>
        )}

        <TextareaAutosize
          ref={inputRef}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          minRows={2}
          maxRows={6}
          className="bg-transparent placeholder:text-[15.5px] placeholder:text-pplx-muted-light/75 dark:placeholder:text-pplx-muted-dark/80 text-[15.5px] leading-relaxed text-pplx-ink dark:text-pplx-offwhite resize-none focus:outline-none w-full"
          placeholder={
            activeSpace
              ? `Ask inside "${activeSpace.name}"...`
              : 'Ask anything...'
          }
        />

        <div className="flex flex-row flex-wrap items-center justify-between mt-3 pt-1 gap-2">
          {/* Left: Search / Pro / Research / Council Segmented Pill */}
          <Optimization />

          {/* Right: Focus Sources, Model, Attach, Incognito, Voice, Teal Submit */}
          <div className="flex flex-row items-center gap-1">
            <Sources />
            <ModelSelector />
            <Attach />

            <button
              type="button"
              onClick={() => {
                const next = !incognito;
                setIncognito(next);
                toast.info(
                  next
                    ? 'Incognito enabled — this thread will not be saved.'
                    : 'Incognito disabled — threads save to Library.',
                );
              }}
              title={
                incognito
                  ? 'Incognito mode ON (click to disable)'
                  : 'Enable Incognito private search'
              }
              aria-label="Toggle incognito mode"
              className={cn(
                'inline-flex items-center justify-center h-8 w-8 rounded-lg transition-colors duration-150',
                incognito
                  ? 'bg-pplx-teal/15 dark:bg-pplx-cyan/20 text-pplx-teal dark:text-pplx-cyan'
                  : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-secondary dark:hover:bg-[#383838] hover:text-pplx-ink dark:hover:text-pplx-offwhite',
              )}
            >
              <EyeOff size={15.5} />
            </button>

            <button
              type="button"
              onClick={handleToggleVoice}
              title={listening ? 'Stop voice dictation' : 'Voice search'}
              aria-label="Voice search"
              className={cn(
                'inline-flex items-center justify-center h-8 w-8 rounded-lg transition-colors duration-150',
                listening
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 animate-pulse'
                  : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-secondary dark:hover:bg-[#383838] hover:text-pplx-ink dark:hover:text-pplx-offwhite',
              )}
            >
              {listening ? <MicOff size={15.5} /> : <Mic size={15.5} />}
            </button>

            <button
              type="submit"
              aria-label="Submit search"
              disabled={message.trim().length === 0}
              className="ml-1 flex items-center justify-center h-8 w-8 rounded-full bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] hover:bg-pplx-teal-hover dark:hover:bg-pplx-cyan-hover disabled:bg-light-200 dark:disabled:bg-[#424242] disabled:text-pplx-muted-light/60 dark:disabled:text-pplx-muted-dark/60 transition-all duration-150 active:scale-95"
            >
              <ArrowRight size={16} strokeWidth={2.25} />
            </button>
          </div>
        </div>
      </div>
    </form>
  );
};

export default EmptyChatMessageInput;

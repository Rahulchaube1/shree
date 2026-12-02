'use client';

import { cn } from '@/lib/utils';
import { ArrowUp, Sparkles, Mic, MicOff, Scale } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import TextareaAutosize from 'react-textarea-autosize';
import AttachSmall from './MessageInputActions/AttachSmall';
import ModelSelector from './MessageInputActions/ChatModelSelector';
import { useChat } from '@/lib/hooks/useChat';
import { toast } from 'sonner';

const MessageInput = () => {
  const { loading, sendMessage, optimizationMode, setOptimizationMode } =
    useChat();

  const [message, setMessage] = useState('');
  const [textareaRows, setTextareaRows] = useState(1);
  const [mode, setMode] = useState<'multi' | 'single'>('single');
  const [listening, setListening] = useState(false);

  const isCouncil = optimizationMode === 'council';
  const isPro = optimizationMode !== 'speed' && !isCouncil;

  const cycleMode = () => {
    if (optimizationMode === 'speed') setOptimizationMode('balanced');
    else if (optimizationMode === 'balanced' || optimizationMode === 'quality')
      setOptimizationMode('council');
    else setOptimizationMode('speed');
  };

  useEffect(() => {
    if (textareaRows >= 2 && message && mode === 'single') {
      setMode('multi');
    } else if (!message && mode === 'multi') {
      setMode('single');
    }
  }, [textareaRows, mode, message]);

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
      toast.info('Voice dictation requires Web Speech API support.');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.onstart = () => setListening(true);
      recognition.onend = () => setListening(false);
      recognition.onerror = () => setListening(false);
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
    }
  };

  const handleSend = () => {
    if (loading || !message.trim()) return;
    sendMessage(message.trim());
    setMessage('');
  };

  return (
    <div className="relative p-1 rounded-[28px] bg-light-secondary/80 dark:bg-[#303030]/90 border border-light-200 dark:border-[#424242] shadow-[0_6px_28px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        onKeyDown={(e) => {
          if (e.target instanceof HTMLTextAreaElement && !e.nativeEvent.isComposing && e.key === 'Enter' && !e.shiftKey && !loading) {
            e.preventDefault();
            handleSend();
          }
        }}
        className={cn(
          'relative bg-white dark:bg-[#212121] px-3.5 py-2.5 flex items-center overflow-visible border border-light-200/80 dark:border-[#424242] transition-all duration-200 focus-within:border-pplx-teal/60 dark:focus-within:border-pplx-cyan/55',
          mode === 'multi' ? 'flex-col rounded-[22px]' : 'flex-row rounded-full',
        )}
      >
        {mode === 'single' && (
          <div className="mr-1 shrink-0">
            <AttachSmall />
              <ModelSelector />
          </div>
        )}

        <TextareaAutosize
          ref={inputRef}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onHeightChange={(height, props) => {
            setTextareaRows(Math.ceil(height / props.rowHeight));
          }}
          className="transition bg-transparent placeholder:text-pplx-muted-light/75 dark:placeholder:text-pplx-muted-dark/80 placeholder:text-[14.5px] text-[14.5px] text-pplx-ink dark:text-pplx-offwhite resize-none focus:outline-none w-full px-2 max-h-28 lg:max-h-36 flex-grow"
          placeholder="Ask follow-up..."
        />

        {mode === 'single' && (
          <div className="flex items-center gap-1.5 shrink-0 ml-1">
            <button
              type="button"
              onClick={handleToggleVoice}
              title={listening ? 'Stop voice input' : 'Voice follow-up'}
              aria-label="Voice follow-up"
              className={cn(
                'inline-flex items-center justify-center h-8 w-8 rounded-full transition-colors',
                listening
                  ? 'bg-rose-500/15 text-rose-500 animate-pulse'
                  : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-secondary dark:hover:bg-[#383838] hover:text-pplx-ink dark:hover:text-pplx-offwhite',
              )}
            >
              {listening ? <MicOff size={14.5} /> : <Mic size={14.5} />}
            </button>
            <button
              type="button"
              onClick={cycleMode}
              title="Cycle Search → Pro → Council mode"
              className={cn(
                'hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-medium border transition-colors',
                isPro || isCouncil
                  ? 'bg-pplx-teal/10 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan border-pplx-teal/30 dark:border-pplx-cyan/30'
                  : 'text-pplx-muted-light dark:text-pplx-muted-dark border-light-200 dark:border-[#424242] hover:text-pplx-ink dark:hover:text-pplx-offwhite',
              )}
            >
              {isCouncil ? <Scale size={11.5} /> : <Sparkles size={11.5} />}
              <span>{isCouncil ? 'Council' : 'Pro'}</span>
            </button>
            <button
              type="submit"
              aria-label="Send follow-up"
              disabled={message.trim().length === 0 || loading}
              className="flex items-center justify-center h-8 w-8 rounded-full bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] hover:bg-pplx-teal-hover dark:hover:bg-pplx-cyan-hover disabled:bg-light-200 dark:disabled:bg-[#424242] disabled:text-pplx-muted-light/60 dark:disabled:text-pplx-muted-dark/60 transition-all duration-150 active:scale-95"
            >
              <ArrowUp size={16} strokeWidth={2.25} />
            </button>
          </div>
        )}

        {mode === 'multi' && (
          <div className="flex flex-row items-center justify-between w-full pt-2 mt-1 border-t border-light-200/60 dark:border-dark-200/60">
            <div className="flex items-center gap-1.5">
              <AttachSmall />
              <ModelSelector />
              <button
                type="button"
                onClick={handleToggleVoice}
                className={cn(
                  'inline-flex items-center justify-center h-7 w-7 rounded-full transition-colors',
                  listening
                    ? 'bg-rose-500/15 text-rose-500 animate-pulse'
                    : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-secondary dark:hover:bg-[#383838]',
                )}
              >
                {listening ? <MicOff size={14} /> : <Mic size={14} />}
              </button>
              <button
                type="button"
                onClick={cycleMode}
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-medium border transition-colors',
                  isPro || isCouncil
                    ? 'bg-pplx-teal/10 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan border-pplx-teal/30 dark:border-pplx-cyan/30'
                    : 'text-pplx-muted-light dark:text-pplx-muted-dark border-light-200 dark:border-[#424242]',
                )}
              >
                {isCouncil ? <Scale size={11.5} /> : <Sparkles size={11.5} />}
                <span>{isCouncil ? 'Council' : 'Pro'}</span>
              </button>
            </div>
            <button
              type="submit"
              aria-label="Send follow-up"
              disabled={message.trim().length === 0 || loading}
              className="flex items-center justify-center h-8 w-8 rounded-full bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] hover:bg-pplx-teal-hover dark:hover:bg-pplx-cyan-hover disabled:bg-light-200 dark:disabled:bg-[#424242] disabled:text-pplx-muted-light/60 dark:disabled:text-pplx-muted-dark/60 transition-all duration-150 active:scale-95"
            >
              <ArrowUp size={16} strokeWidth={2.25} />
            </button>
          </div>
        )}
      </form>
    </div>
  );
};

export default MessageInput;

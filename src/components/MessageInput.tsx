'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  FileText,
  EyeOff,
  Globe,
  LoaderCircle,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  X,
} from '@/components/brand/Icons';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import TextareaAutosize from 'react-textarea-autosize';
import { toast } from 'sonner';
import { accountStorage } from '@/lib/account/browser';
import { useChat } from '@/lib/hooks/useChat';
import { uploadDocument } from '@/lib/uploads/browser';
import { maxDocuments, omitFolderPath } from '@/lib/uploads/formats';
import { Library as Folder } from '@/components/brand/Icons';
import ModelSelector from './MessageInputActions/ChatModelSelector';
import { sourcesList, MODES } from './MessageInputActions/options';
import type { File as ChatFile } from './ChatWindow';

export default function MessageInput({
  welcome = false,
}: {
  welcome?: boolean;
}) {
  const {
    loading,
    sendMessage,
    incognito,
    setIncognito,
    activeSpace,
    setActiveSpace,
    chatId,
    files,
    setFiles,
    setFileIds,
    optimizationMode,
    setOptimizationMode,
    sources,
    setSources,
  } = useChat();
  const draftKey = incognito ? null : 'draft:' + (welcome ? 'new' : chatId);
  const keepDraft = useRef(false);
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const folder = useRef<HTMLInputElement | null>(null);
  const [progress, setProgress] = useState('');
  const [uploadIssues, setUploadIssues] = useState<string[]>([]);
  const picker = useRef<HTMLInputElement>(null);
  const recognition = useRef<any>(null);
  const mounted = useRef(true);

  function edit(value: string) {
    setMessage(value);
    if (draftKey) {
      try {
        if (value) accountStorage.setItem(draftKey, value);
        else accountStorage.removeItem(draftKey);
      } catch {
        /* Typing still works in browsers that disable storage. */
      }
    }
  }
  useEffect(() => {
    if (keepDraft.current) {
      keepDraft.current = false;
      return;
    }
    try {
      setMessage(draftKey ? accountStorage.getItem(draftKey) || '' : '');
    } catch {
      setMessage('');
    }
  }, [draftKey]);
  useEffect(() => {
    mounted.current = true;
    setVoiceAvailable(
      Boolean(
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition,
      ),
    );
    const shortcut = (event: KeyboardEvent) => {
      if (
        event.key === '/' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !document.querySelector('dialog[open]') &&
        !(event.target as HTMLElement)?.closest(
          'input,textarea,select,[contenteditable=true]',
        )
      ) {
        event.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener('keydown', shortcut);
    return () => {
      mounted.current = false;
      recognition.current?.abort();
      document.removeEventListener('keydown', shortcut);
    };
  }, []);
  useEffect(() => {
    const editPrompt = (event: Event) => {
      const original = (event as CustomEvent<string>).detail;
      if (typeof original !== 'string') return;
      edit(original);
      input.current?.focus();
      input.current?.scrollIntoView({ block: 'nearest' });
    };
    window.addEventListener('qknow:edit-prompt', editPrompt);
    return () => window.removeEventListener('qknow:edit-prompt', editPrompt);
  }, [draftKey]);

  function voice() {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    try {
      const Speech =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;
      if (!Speech) return;
      const rec = new Speech();
      recognition.current = rec;
      rec.lang = document.documentElement.lang || navigator.language;
      const prefix = message.trimEnd();
      rec.onstart = () => setListening(true);
      rec.onend = () => {
        if (mounted.current) setListening(false);
      };
      rec.onerror = (e: { error: string }) => {
        if (e.error !== 'aborted' && mounted.current)
          toast.error(
            e.error === 'not-allowed'
              ? 'Allow microphone access to dictate.'
              : 'Dictation stopped. Please try again.',
          );
      };
      rec.onresult = (e: any) => {
        if (mounted.current)
          edit([prefix, e.results[0][0].transcript].filter(Boolean).join(' '));
      };
      rec.start();
    } catch {
      toast.error('The microphone could not start.');
    }
  }

  async function attach(selection: FileList | null) {
    if (!selection?.length || uploading) return;
    const chosen = Array.from(selection).filter(
      (f) => !f.webkitRelativePath || !omitFolderPath(f.webkitRelativePath),
    );
    if (picker.current) picker.current.value = '';
    if (folder.current) folder.current.value = '';
    const room = Math.max(0, maxDocuments - files.length);
    const issues: string[] = [];
    if (chosen.length > room)
      issues.push(
        'A conversation supports ' +
          maxDocuments +
          ' documents. Select the remaining files in a new thread.',
      );
    if (!chosen.length) issues.push('No readable files were selected.');
    setUploading(true);
    setUploadIssues([]);
    const attached: ChatFile[] = [];
    try {
      for (const [i, file] of chosen.slice(0, room).entries()) {
        if (!mounted.current) break;
        setProgress(
          'Attaching ' +
            (i + 1) +
            ' of ' +
            Math.min(room, chosen.length) +
            ' · ' +
            file.name,
        );
        try {
          attached.push(
            await uploadDocument(file, (s) => {
              if (mounted.current) setProgress(s);
            }),
          );
        } catch (e) {
          issues.push(
            file.name +
              ' · ' +
              (e instanceof Error ? e.message : 'Upload failed.'),
          );
        }
      }
    } finally {
      if (mounted.current) {
        if (attached.length) updateFiles([...files, ...attached]);
        setUploadIssues(issues);
        setUploading(false);
        setProgress('');
      }
    }
  }

  function updateFiles(next: ChatFile[]) {
    setFiles(next);
    setFileIds(next.map((file) => file.fileId));
  }
  function toggleSource(key: string) {
    if (key === 'writing') {
      setSources(sources.includes(key) ? ['web'] : ['writing']);
      return;
    }
    const current = sources.filter((source) => source !== 'writing');
    const next = current.includes(key)
      ? current.filter((source) => source !== key)
      : [...current, key];
    setSources(next.length ? next : ['writing']);
  }
  function submit() {
    const value = message.trim();
    if (loading || uploading || !value) return;
    recognition.current?.abort();
    edit('');
    void sendMessage(value);
  }
  return (
    <form
      className="q-composer"
      aria-label="Chat composer"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {(incognito || activeSpace) && (
        <div className="q-attached">
          {incognito && (
            <span>
              <EyeOff size={14} />
              Temporary chat
            </span>
          )}
          {activeSpace && (
            <span>
              {activeSpace.name}
              <button
                type="button"
                aria-label="Leave space"
                onClick={() => {
                  setActiveSpace(null);
                  accountStorage.removeItem('qknow_active_space');
                }}
              >
                <X size={14} />
              </button>
            </span>
          )}
        </div>
      )}
      {uploadIssues.length > 0 && (
        <div role="alert" className="q-file-feedback">
          {uploadIssues.map((issue, i) => (
            <p key={i}>{issue}</p>
          ))}
          <button type="button" onClick={() => setUploadIssues([])}>
            Dismiss
          </button>
        </div>
      )}
      {uploading && (
        <p role="status" className="q-file-feedback">
          {progress}
        </p>
      )}
      {!!files.length && (
        <div className="q-attached">
          {files.map((f) => (
            <span key={f.fileId}>
              <FileText size={15} />
              {f.fileName}
              <button
                type="button"
                disabled={uploading}
                aria-label={'Remove ' + f.fileName}
                onClick={() =>
                  updateFiles(files.filter((x) => x.fileId !== f.fileId))
                }
              >
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
      <TextareaAutosize
        ref={input}
        minRows={1}
        maxRows={7}
        maxLength={24000}
        aria-label="Message Qknows"
        placeholder={welcome ? 'Message Qknows…' : 'Ask a follow-up…'}
        value={message}
        onChange={(e) => edit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <div className="q-composer-controls">
        <Popover className="relative shrink-0">
          <PopoverButton
            type="button"
            title="Tools and files"
            aria-label="Tools and files"
            className="q-icon-button"
          >
            <Plus size={21} />
          </PopoverButton>
          <PopoverPanel
            anchor={{ to: welcome ? 'bottom start' : 'top start', gap: 8 }}
            className="q-tools-popup"
          >
            {({ close }) => (
              <>
                <button
                  type="button"
                  className="q-tool-action"
                  disabled={uploading}
                  onClick={() => {
                    picker.current?.click();
                    close();
                  }}
                >
                  <Paperclip size={17} />
                  Attach documents
                </button>
                <button
                  type="button"
                  className="q-tool-action"
                  disabled={uploading}
                  onClick={() => {
                    folder.current?.click();
                    close();
                  }}
                >
                  <Folder size={17} />
                  Attach folder
                </button>
                {welcome && (
                  <button
                    type="button"
                    className="q-tool-action"
                    aria-pressed={incognito}
                    onClick={() => {
                      if (!incognito && draftKey) {
                        accountStorage.removeItem(draftKey);
                        keepDraft.current = true;
                      }
                      setIncognito(!incognito);
                      close();
                    }}
                  >
                    <EyeOff size={17} />
                    {incognito ? 'Leave temporary chat' : 'Temporary chat'}
                  </button>
                )}
                <label className="q-tool-mode">
                  Answer mode
                  <select
                    value={optimizationMode}
                    onChange={(e) => setOptimizationMode(e.target.value)}
                  >
                    {MODES.map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>
                <fieldset>
                  <legend>Sources</legend>
                  {sourcesList.map((m) => (
                    <label key={m.key} title={m.description}>
                      {m.icon}
                      <span>{m.name}</span>
                      <input
                        type="checkbox"
                        checked={sources.includes(m.key)}
                        onChange={() => toggleSource(m.key)}
                      />
                      <Check aria-hidden="true" size={15} />
                    </label>
                  ))}
                </fieldset>
              </>
            )}
          </PopoverPanel>
        </Popover>
        <input
          ref={picker}
          type="file"
          hidden
          multiple
          aria-label="Attach documents"
          onChange={(e) => void attach(e.target.files)}
        />
        <input
          ref={(el) => {
            folder.current = el;
            if (el) el.setAttribute('webkitdirectory', '');
          }}
          type="file"
          multiple
          hidden
          aria-label="Choose a folder"
          onChange={(e) => void attach(e.target.files)}
        />
        <ModelSelector />
        {sources.length > 0 && sources[0] !== 'writing' && (
          <span className="q-search-indicator" title={sources.join(', ')}>
            <Globe size={13} />
            {sources.length === 1
              ? sourcesList.find((s) => s.key === sources[0])?.name || 'Search'
              : sources.length + ' sources'}
          </span>
        )}
        <span className="q-composer-spacer" />
        {uploading && (
          <span role="status" aria-label="Attaching documents">
            <LoaderCircle className="animate-spin" size={16} />
          </span>
        )}
        {voiceAvailable && (
          <button
            type="button"
            className="q-icon-button"
            aria-label={listening ? 'Stop dictation' : 'Dictate a message'}
            aria-pressed={listening}
            onClick={voice}
          >
            {listening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
        )}
        <button
          type="submit"
          className="q-send"
          aria-label="Send message"
          title="Send message"
          disabled={!message.trim() || loading || uploading}
        >
          {loading ? (
            <LoaderCircle className="animate-spin" size={17} />
          ) : (
            <ArrowUp size={19} />
          )}
        </button>
      </div>
    </form>
  );
}

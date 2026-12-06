'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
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
import {
  classifyAttachmentKind,
  formatAttachmentSize,
  maxAttachments,
  omitFolderPath,
} from '@/lib/uploads/formats';
import { Library as Folder } from '@/components/brand/Icons';
import ModelSelector from './MessageInputActions/ChatModelSelector';
import SearchOptions from './MessageInputActions/SearchOptions';
import QknowsLens, { QknowsLensIcon } from './QknowsLens';
import QknowsVoiceAssistant from './QknowsVoiceAssistant';
import type { LensMode } from '@/lib/lens';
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
  } = useChat();
  const draftKey = incognito ? null : 'draft:' + (welcome ? 'new' : chatId);
  const keepDraft = useRef(false);
  const searchButton = useRef<HTMLButtonElement>(null);
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const [lensOpen, setLensOpen] = useState(false);
  const [lensMode, setLensMode] = useState<LensMode>('translate');
  const [voiceCallOpen, setVoiceCallOpen] = useState(false);
  const closeVoice = useCallback(() => setVoiceCallOpen(false), []);
  const closeLens = useCallback(() => setLensOpen(false), []);
  const [dragActive, setDragActive] = useState(false);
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
    const openLens = (event: Event) => {
      const detail = (event as CustomEvent<LensMode | undefined>).detail;
      if (detail) setLensMode(detail);
      setLensOpen(true);
    };
    const openVoice = () => setVoiceCallOpen(true);
    window.addEventListener('qknow:edit-prompt', editPrompt);
    window.addEventListener('qknow:open-lens', openLens);
    window.addEventListener('qknow:open-voice', openVoice);
    return () => {
      window.removeEventListener('qknow:edit-prompt', editPrompt);
      window.removeEventListener('qknow:open-lens', openLens);
      window.removeEventListener('qknow:open-voice', openVoice);
    };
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

  async function attach(selection: FileList | File[] | null) {
    if (!selection?.length || uploading) return;
    const chosen = Array.from(selection).filter(
      (f) => !f.webkitRelativePath || !omitFolderPath(f.webkitRelativePath),
    );
    if (picker.current) picker.current.value = '';
    if (folder.current) folder.current.value = '';
    const room = Math.max(0, maxAttachments - files.length);
    const issues: string[] = [];
    if (room === 0) {
      issues.push(
        `Maximum of ${maxAttachments} attachments reached. Remove a file to add another.`,
      );
      setUploadIssues(issues);
      return;
    }
    if (chosen.length > room)
      issues.push(
        `You can attach up to ${maxAttachments} files at a time. Attaching the first ${room} file${room > 1 ? 's' : ''}.`,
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

  function submit(overridePrompt?: string) {
    const typed = (overridePrompt ?? message).trim();
    const fallbackPrompt =
      !typed && files.length > 0
        ? files.length === 1
          ? `Analyze and provide a well-structured summary and key insights for the attached file (${files[0].fileName}).`
          : `Analyze all ${files.length} attached files (${files.map((f) => f.fileName).join(', ')}). Provide a well-structured executive overview, file-by-file breakdown, comparison table where relevant, and key takeaways.`
        : '';
    const value = typed || fallbackPrompt;
    if (loading || uploading || !value) return;
    recognition.current?.abort();
    edit('');
    void sendMessage(value);
  }
  return (
    <>
    <form
      className={`q-composer ${dragActive ? 'q-composer-drag' : ''}`}
      aria-label="Chat composer"
      onDragOver={(e) => {
        if (Array.from(e.dataTransfer.types || []).includes('Files')) {
          e.preventDefault();
          if (!dragActive) setDragActive(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragActive(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        if (e.dataTransfer.files?.length) {
          void attach(e.dataTransfer.files);
        }
      }}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {dragActive && (
        <div className="q-drop-overlay" aria-hidden="true">
          <Paperclip size={18} />
          <span>
            Drop up to {maxAttachments} PDFs, photos, screenshots, docs, or files
          </span>
        </div>
      )}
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
        <div className="q-attach-tray">
          <div className="q-attach-tray-head">
            <span className="q-attach-counter">
              <Paperclip size={13} />
              {files.length} / {maxAttachments} attached
            </span>
            <div className="q-attach-tray-actions">
              {files.length < maxAttachments && (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => picker.current?.click()}
                >
                  + Add more
                </button>
              )}
              <button
                type="button"
                disabled={uploading}
                onClick={() => updateFiles([])}
              >
                Clear all
              </button>
            </div>
          </div>
          <div className="q-attach-grid">
            {files.map((f) => {
              const kind = classifyAttachmentKind(f.fileName);
              const sizeLabel = formatAttachmentSize(f.fileSize);
              return (
                <div key={f.fileId} className="q-attach-chip">
                  {f.previewUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={f.previewUrl}
                      alt={f.fileName}
                      className="q-attach-thumb"
                    />
                  ) : (
                    <span className={`q-attach-kind q-attach-kind-${kind}`}>
                      {kind === 'pdf'
                        ? 'PDF'
                        : kind === 'image'
                          ? 'IMG'
                          : kind === 'doc'
                            ? 'DOC'
                            : kind === 'sheet'
                              ? 'XLS'
                              : kind === 'slide'
                                ? 'PPT'
                                : kind === 'code'
                                  ? 'CODE'
                                  : kind === 'text'
                                    ? 'TXT'
                                    : 'FILE'}
                    </span>
                  )}
                  <div className="q-attach-meta">
                    <strong title={f.fileName}>{f.fileName}</strong>
                    {sizeLabel && <small>{sizeLabel}</small>}
                  </div>
                  <button
                    type="button"
                    className="q-attach-remove"
                    disabled={uploading}
                    aria-label={'Remove ' + f.fileName}
                    onClick={() =>
                      updateFiles(files.filter((x) => x.fileId !== f.fileId))
                    }
                  >
                    <X size={13} />
                  </button>
                </div>
              );
            })}
          </div>
          {!message.trim() && !loading && !uploading && (
            <div className="q-attach-prompts">
              {[
                files.length > 1
                  ? 'Summarize & compare all attached files in a structured report'
                  : 'Summarize this file with key points and takeaways',
                'Extract key facts, figures, dates & tables',
                'Explain what is shown and highlight action items',
              ].map((quick) => (
                <button
                  key={quick}
                  type="button"
                  className="q-attach-prompt-pill"
                  onClick={() => submit(quick)}
                >
                  {quick}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <TextareaAutosize
        ref={input}
        minRows={1}
        maxRows={7}
        maxLength={24000}
        aria-label="Message Qknows"
        placeholder={
          files.length
            ? `Ask anything about your ${files.length} attached file${files.length > 1 ? 's' : ''}…`
            : welcome
              ? 'Ask Qknows or drop up to 15 files…'
              : 'Ask a follow-up…'
        }
        value={message}
        onChange={(e) => edit(e.target.value)}
        onPaste={(e) => {
          const items = e.clipboardData?.items;
          if (!items) return;
          const pastedFiles: File[] = [];
          for (const item of Array.from(items)) {
            if (item.kind === 'file') {
              const f = item.getAsFile();
              if (f) pastedFiles.push(f);
            }
          }
          if (pastedFiles.length) {
            e.preventDefault();
            void attach(pastedFiles);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <div className="q-composer-controls">
        <div className="q-composer-group q-composer-options">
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
                  disabled={uploading || files.length >= maxAttachments}
                  onClick={() => {
                    picker.current?.click();
                    close();
                  }}
                >
                  <Paperclip size={17} />
                  Attach PDFs, photos &amp; files ({files.length}/{maxAttachments})
                </button>
                <button
                  type="button"
                  className="q-tool-action"
                  disabled={uploading || files.length >= maxAttachments}
                  onClick={() => {
                    folder.current?.click();
                    close();
                  }}
                >
                  <Folder size={17} />
                  Attach folder (up to {maxAttachments})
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
                <button
                  type="button"
                  className="q-tool-action"
                  onClick={() => {
                    close();
                    requestAnimationFrame(() => searchButton.current?.click());
                  }}
                >
                  <Globe size={17} /> Search options
                </button>
              </>
            )}
          </PopoverPanel>
        </Popover>
        <input
          ref={picker}
          type="file"
          hidden
          multiple
          accept="*/*"
          aria-label="Attach up to 15 PDFs, photos, screenshots, docs, or files"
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
        <button
          type="button"
          className={`q-attach-trigger ${files.length ? 'q-attach-trigger-active' : ''}`}
          disabled={uploading || files.length >= maxAttachments}
          aria-label={`Attach up to ${maxAttachments} files, PDFs, photos, or screenshots`}
          title={`Attach up to ${maxAttachments} PDFs, photos, screenshots, docs or any file`}
          onClick={() => picker.current?.click()}
        >
          <Paperclip size={15} />
          {files.length > 0 && (
            <span>
              {files.length}/{maxAttachments}
            </span>
          )}
        </button>
        <ModelSelector />
        <SearchOptions buttonRef={searchButton} welcome={welcome} />
        </div>
        <div className="q-composer-group q-composer-actions">
        {uploading && (
          <span role="status" aria-label="Attaching files">
            <LoaderCircle className="animate-spin" size={16} />
          </span>
        )}
        <button
          type="button"
          className="q-lens-trigger"
          aria-label="Open Qknows Lens for visual search, live translation, OCR, QR and math"
          title="Qknows Lens — Visual search, live translate, OCR, QR & math solver"
          onClick={() => {
            setLensMode('translate');
            setLensOpen(true);
          }}
        >
          <QknowsLensIcon size={16} />
          <span>Lens</span>
        </button>
        <button
          type="button"
          className="q-voice-trigger"
          aria-label="Start Qknows Voice Call Assistant with English voice and captions"
          title="Talk with Qknows in English"
          onClick={() => setVoiceCallOpen(true)}
        >
          <img className="q-tool-art" src="/brand/qknows/art/voice-microphone.webp" alt="" width="20" height="20" />
          <span>Voice</span>
        </button>
        {voiceAvailable && (
          <button
            type="button"
            className="q-icon-button"
            aria-label={listening ? 'Stop dictation' : 'Dictate a message'}
            aria-pressed={listening}
            title="Dictate text into search box"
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
          disabled={(!message.trim() && files.length === 0) || loading || uploading}
        >
          {loading ? (
            <LoaderCircle className="animate-spin" size={17} />
          ) : (
            <ArrowUp size={19} />
          )}
        </button>
        </div>
      </div>
    </form>
    <QknowsLens
      welcome={Boolean(welcome)}
      open={lensOpen}
      initialMode={lensMode}
      onClose={closeLens}
      onAskQknows={(prompt) => void sendMessage(prompt)}
    />
    <QknowsVoiceAssistant
      welcome={Boolean(welcome)}
      open={voiceCallOpen}
      onClose={closeVoice}
      onSendToMainChat={(prompt) => void sendMessage(prompt)}
    />
    </>
  );
}

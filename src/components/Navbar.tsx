'use client';

import {
  Clock,
  Plus,
  Share2,
  FileText,
  FileDown,
  Link2,
  Check,
  BookOpenCheck,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { useEffect, useState, Fragment } from 'react';
import { formatTimeDifference } from '@/lib/utils';
import DeleteChat from './DeleteChat';
import {
  Popover,
  PopoverButton,
  PopoverPanel,
  Transition,
} from '@headlessui/react';
import jsPDF from 'jspdf';
import { useChat, Section } from '@/lib/hooks/useChat';
import { SourceBlock } from '@/lib/types';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

const downloadFile = (filename: string, content: string, type: string) => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 0);
};

const exportAsMarkdown = (sections: Section[], title: string) => {
  const date = new Date(
    sections[0].message.createdAt || Date.now(),
  ).toLocaleString();
  let md = `# Qknow Thread Export: ${title}\n\n`;
  md += `*Exported on: ${date}*\n\n---\n`;

  sections.forEach((section) => {
    md += `\n## ${section.message.query}\n\n`;

    if (section.message.responseBlocks.length > 0) {
      md += `${section.message.responseBlocks
        .filter((b) => b.type === 'text')
        .map((block) => block.data)
        .join('\n')}\n`;
    }

    const sourceResponseBlock = section.message.responseBlocks.find(
      (block) => block.type === 'source',
    ) as SourceBlock | undefined;

    if (
      sourceResponseBlock &&
      sourceResponseBlock.data &&
      sourceResponseBlock.data.length > 0
    ) {
      md += `\n### Sources\n`;
      sourceResponseBlock.data.forEach((src: any, i: number) => {
        const url = src.metadata?.url || '';
        const srcTitle = src.metadata?.title || url;
        md += `${i + 1}. [${srcTitle}](${url})\n`;
      });
    }
    md += '\n---\n';
  });
  downloadFile(`${title || 'thread'}.md`, md, 'text/markdown');
};

const exportAsPDF = (sections: Section[], title: string) => {
  const doc = new jsPDF();
  const date = new Date(
    sections[0]?.message?.createdAt || Date.now(),
  ).toLocaleString();
  let y = 15;
  const pageHeight = doc.internal.pageSize.height;
  doc.setFontSize(18);
  doc.text(`Qknow Thread: ${title}`, 10, y);
  y += 8;
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Exported on: ${date}`, 10, y);
  y += 8;
  doc.setDrawColor(210);
  doc.line(10, y, 200, y);
  y += 6;
  doc.setTextColor(25);

  sections.forEach((section) => {
    if (y > pageHeight - 30) {
      doc.addPage();
      y = 15;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    const userLines = doc.splitTextToSize(section.message.query, 185);
    for (let i = 0; i < userLines.length; i++) {
      if (y > pageHeight - 20) {
        doc.addPage();
        y = 15;
      }
      doc.text(userLines[i], 10, y);
      y += 6;
    }
    y += 3;

    if (section.message.responseBlocks.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      const cleanBody = section.parsedTextBlocks
        .join('\n')
        .replace(/<[^>]+>/g, '');
      const assistantLines = doc.splitTextToSize(cleanBody, 185);
      for (let i = 0; i < assistantLines.length; i++) {
        if (y > pageHeight - 20) {
          doc.addPage();
          y = 15;
        }
        doc.text(assistantLines[i], 10, y);
        y += 5.5;
      }

      const sourceResponseBlock = section.message.responseBlocks.find(
        (block) => block.type === 'source',
      ) as SourceBlock | undefined;

      if (sourceResponseBlock?.data?.length) {
        y += 3;
        doc.setFontSize(10);
        doc.setTextColor(80);
        if (y > pageHeight - 20) {
          doc.addPage();
          y = 15;
        }
        doc.text('Sources:', 10, y);
        y += 5;
        sourceResponseBlock.data.forEach((src: any, i: number) => {
          const url = src.metadata?.url || '';
          if (y > pageHeight - 15) {
            doc.addPage();
            y = 15;
          }
          doc.text(`[${i + 1}] ${url}`, 12, y);
          y += 5;
        });
        doc.setTextColor(25);
      }
      y += 6;
    }
  });
  doc.save(`${title || 'thread'}.pdf`);
};

const Navbar = () => {
  const router = useRouter();
  const [title, setTitle] = useState<string>('');
  const [timeAgo, setTimeAgo] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const { sections, chatId, incognito, loading } = useChat();

  useEffect(() => {
    if (sections.length > 0 && sections[0].message) {
      const rawTitle = sections[0].message.query || 'New Thread';
      const newTitle =
        rawTitle.length > 48
          ? `${rawTitle.substring(0, 48).trim()}...`
          : rawTitle;

      setTitle(newTitle);
      setTimeAgo(
        formatTimeDifference(new Date(), sections[0].message.createdAt),
      );
    }
  }, [sections]);

  useEffect(() => {
    const intervalId = setInterval(() => {
      if (sections.length > 0 && sections[0].message) {
        setTimeAgo(
          formatTimeDifference(new Date(), sections[0].message.createdAt),
        );
      }
    }, 10000);

    return () => clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      toast.success('Thread link copied');
      setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  const handlePublishPage = async () => {
    if (publishing || sections.length === 0) return;
    setPublishing(true);
    try {
      const pageTitle = sections[0].message.query || 'Qknow Research Report';
      const markdownParts = sections.map((sec) => {
        const body = sec.message.responseBlocks
          .filter((b) => b.type === 'text')
          .map((b) => b.data)
          .join('\n\n');
        return `## ${sec.message.query}\n\n${body}`;
      });
      const allSources = sections.flatMap((sec) => {
        const sBlock = sec.message.responseBlocks.find(
          (b) => b.type === 'source',
        ) as SourceBlock | undefined;
        return (sBlock?.data || []).map((s: any) => ({
          title: s.metadata?.title || s.metadata?.url || 'Source',
          url: s.metadata?.url || '',
        }));
      });
      const dedupSources = allSources.filter(
        (s, idx, arr) => s.url && arr.findIndex((x) => x.url === s.url) === idx,
      );

      const res = await fetch('/api/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: pageTitle,
          subtitle: `Published Qknow Research Brief · ${dedupSources.length} verified sources`,
          content: markdownParts.join('\n\n---\n\n'),
          sources: dedupSources,
          sourceChatId: chatId,
        }),
      });
      if (!res.ok) throw new Error('Failed to publish page');
      const data = await res.json();
      toast.success('Published to Qknow Pages!', {
        action: {
          label: 'Open Page',
          onClick: () => router.push(`/pages?id=${data.page?.id || ''}`),
        },
      });
    } catch {
      toast.error('Could not publish page right now');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <header className="sticky -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 top-0 z-40 bg-light-primary/90 dark:bg-dark-primary/90 backdrop-blur-md border-b border-light-200/80 dark:border-dark-200/80">
      <div className="h-14 flex items-center justify-between gap-3">
        {/* Left: Timestamp / Incognito Pill / Mobile New Thread */}
        <div className="flex items-center min-w-0 gap-2">
          <a
            href="/"
            title="New Thread"
            className="lg:hidden p-2 -ml-2 rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-secondary dark:hover:bg-dark-secondary transition-colors"
          >
            <Plus size={18} />
          </a>
          <div className="hidden sm:flex items-center gap-1.5 text-pplx-muted-light dark:text-pplx-muted-dark">
            <Clock size={13.5} />
            <span className="text-[12px] whitespace-nowrap">
              {timeAgo ? `${timeAgo} ago` : 'Just now'}
            </span>
          </div>
          {incognito && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-pplx-teal/10 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan border border-pplx-teal/25">
              <EyeOff size={11} />
              <span>Incognito</span>
            </span>
          )}
        </div>

        {/* Center: Thread Title */}
        <div className="flex-1 min-w-0 max-w-md mx-auto">
          <p className="text-center text-[13px] font-medium text-pplx-ink/85 dark:text-pplx-offwhite/85 truncate">
            {title || 'New Thread'}
          </p>
        </div>

        {/* Right: Publish Page + Share + Delete */}
        <div className="flex items-center gap-2 shrink-0">
          {sections.length > 0 && !loading && (
            <button
              type="button"
              disabled={publishing}
              onClick={handlePublishPage}
              title="Convert this thread into an editable Qknow Page"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-200 dark:border-[#323535] bg-white dark:bg-[#202222] text-pplx-ink dark:text-pplx-offwhite hover:border-pplx-teal/60 dark:hover:border-pplx-cyan/60 hover:text-pplx-teal dark:hover:text-pplx-cyan text-[12.5px] font-medium transition-colors disabled:opacity-50"
            >
              {publishing ? (
                <Loader2 size={13.5} className="animate-spin" />
              ) : (
                <BookOpenCheck size={13.5} />
              )}
              <span>Publish Page</span>
            </button>
          )}

          <Popover className="relative">
            <PopoverButton className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#13343B] hover:bg-pplx-teal-hover dark:hover:bg-pplx-cyan-hover text-[12.5px] font-medium transition-colors active:scale-95 focus:outline-none">
              <Share2 size={13.5} />
              <span>Share</span>
            </PopoverButton>
            <Transition
              as={Fragment}
              enter="transition ease-out duration-150"
              enterFrom="opacity-0 translate-y-1 scale-95"
              enterTo="opacity-100 translate-y-0 scale-100"
              leave="transition ease-in duration-100"
              leaveFrom="opacity-100 translate-y-0 scale-100"
              leaveTo="opacity-0 translate-y-1 scale-95"
            >
              <PopoverPanel className="absolute right-0 mt-2 w-60 origin-top-right rounded-xl bg-white dark:bg-[#202222] border border-light-200 dark:border-dark-200 shadow-xl shadow-black/10 dark:shadow-black/40 z-50 p-1.5">
                <div className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-pplx-muted-light dark:text-pplx-muted-dark">
                  Share &amp; Export
                </div>
                <div className="space-y-0.5">
                  <button
                    type="button"
                    onClick={handlePublishPage}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left rounded-lg hover:bg-light-secondary dark:hover:bg-[#2A2C2C] transition-colors"
                  >
                    <BookOpenCheck
                      size={15}
                      className="text-pplx-teal dark:text-pplx-cyan shrink-0"
                    />
                    <div>
                      <p className="text-[13px] font-medium text-pplx-ink dark:text-pplx-offwhite leading-tight">
                        Publish to Qknow Pages
                      </p>
                      <p className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark">
                        Editable editorial article
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left rounded-lg hover:bg-light-secondary dark:hover:bg-[#2A2C2C] transition-colors"
                  >
                    {copiedLink ? (
                      <Check
                        size={15}
                        className="text-pplx-teal dark:text-pplx-cyan shrink-0"
                      />
                    ) : (
                      <Link2
                        size={15}
                        className="text-pplx-teal dark:text-pplx-cyan shrink-0"
                      />
                    )}
                    <div>
                      <p className="text-[13px] font-medium text-pplx-ink dark:text-pplx-offwhite leading-tight">
                        {copiedLink ? 'Link Copied' : 'Copy Thread Link'}
                      </p>
                      <p className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark">
                        Direct thread URL
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left rounded-lg hover:bg-light-secondary dark:hover:bg-[#2A2C2C] transition-colors"
                    onClick={() => exportAsMarkdown(sections, title || '')}
                  >
                    <FileText
                      size={15}
                      className="text-pplx-teal dark:text-pplx-cyan shrink-0"
                    />
                    <div>
                      <p className="text-[13px] font-medium text-pplx-ink dark:text-pplx-offwhite leading-tight">
                        Export Markdown
                      </p>
                      <p className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark">
                        Download .md with sources
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left rounded-lg hover:bg-light-secondary dark:hover:bg-[#2A2C2C] transition-colors"
                    onClick={() => exportAsPDF(sections, title || '')}
                  >
                    <FileDown
                      size={15}
                      className="text-pplx-teal dark:text-pplx-cyan shrink-0"
                    />
                    <div>
                      <p className="text-[13px] font-medium text-pplx-ink dark:text-pplx-offwhite leading-tight">
                        Export PDF
                      </p>
                      <p className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark">
                        Printable document
                      </p>
                    </div>
                  </button>
                </div>
              </PopoverPanel>
            </Transition>
          </Popover>

          {!incognito && (
            <DeleteChat
              redirect
              chatId={chatId!}
              chats={[]}
              setChats={() => {}}
            />
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;

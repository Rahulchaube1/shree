'use client';

import { Check, Copy as CopyIcon } from '@/components/brand/Icons';
import { useState } from 'react';
import { Section } from '@/lib/hooks/useChat';
import { SourceBlock } from '@/lib/types';

const Copy = ({
  section,
  initialMessage,
}: {
  section: Section;
  initialMessage: string;
}) => {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={() => {
        const sources = section.message.responseBlocks.filter(
          (b) => b.type === 'source' && b.data.length > 0,
        ) as SourceBlock[];

        const cleanBody = initialMessage.replace(/<citation[^>]*>(\d+)<\/citation>/g, '[$1]');

        const contentToCopy = `${cleanBody}${
          sources.length > 0
            ? `\n\nSources:\n${sources
                .map((source) => source.data)
                .flat()
                .map(
                  (s, i) =>
                    `[${i + 1}] ${s.metadata.url.startsWith('file_id://') ? s.metadata.fileName || 'Uploaded File' : s.metadata.url}`,
                )
                .join(`\n`)}`
            : ''
        }`;

        navigator.clipboard.writeText(contentToCopy);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-pplx-muted-light dark:text-pplx-muted-dark rounded-lg hover:bg-light-secondary dark:hover:bg-[#383838] hover:text-pplx-ink dark:hover:text-pplx-offwhite transition-colors text-xs font-medium"
    >
      {copied ? (
        <>
          <Check size={14} className="text-pplx-teal dark:text-pplx-cyan" />
          <span className="text-pplx-teal dark:text-pplx-cyan">Copied</span>
        </>
      ) : (
        <>
          <CopyIcon size={14} />
          <span>Copy</span>
        </>
      )}
    </button>
  );
};

export default Copy;

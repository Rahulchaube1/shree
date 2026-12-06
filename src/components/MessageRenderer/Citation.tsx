'use client';

/* eslint-disable @next/next/no-img-element */
import React, { createContext, useContext, useState } from 'react';
import { validSourceLink } from '@/lib/searchNotes';
import { attachmentURL } from '@/lib/uploads/formats';
import { classifySourceTrust } from '@/lib/trustScore';
import type { Chunk } from '@/lib/types';

export const CitationSourcesContext = createContext<Chunk[]>([]);

const getDomainLabel = (href: string) => {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return href;
  }
};

const Citation = ({
  href,
  title,
  children,
}: {
  href: string;
  title?: string;
  children: React.ReactNode;
}) => {
  const sources = useContext(CitationSourcesContext);
  const [open, setOpen] = useState(false);

  if (!validSourceLink(href)) return <span>{children}</span>;
  const domain = getDomainLabel(href);
  const isDocument = href.startsWith('file_id://');
  const indexNum = Number(String(children).trim());
  const matchedSource =
    (Number.isInteger(indexNum) && indexNum > 0
      ? sources[indexNum - 1]
      : undefined) || sources.find((s) => s.metadata?.url === href);

  const trust = classifySourceTrust(href);
  const excerpt = String(
    matchedSource?.metadata?.sourcePassage || matchedSource?.content || '',
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 210);
  const publishedAt =
    typeof matchedSource?.metadata?.publishedAt === 'string'
      ? matchedSource.metadata.publishedAt
      : '';
  const displayTitle =
    title || matchedSource?.metadata?.title || (isDocument ? 'Attached document' : domain);
  const tooltip = isDocument
    ? displayTitle
    : title
      ? `${title} (${domain})`
      : domain;

  return (
    <span
      className="relative inline-block align-baseline"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <a
        href={attachmentURL(href)}
        target="_blank"
        rel="noopener noreferrer"
        title={tooltip}
        className="pplx-citation inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 ml-1 -translate-y-[1px] rounded-full bg-light-200/90 dark:bg-[#383838] text-[10.5px] font-semibold text-pplx-ink/75 dark:text-pplx-offwhite/80 hover:bg-pplx-teal dark:hover:bg-pplx-cyan hover:text-white dark:hover:text-[#171717] transition-colors duration-150 no-underline align-baseline leading-none"
      >
        {children}
      </a>

      {open && (
        <span
          role="tooltip"
          className="q-cite-popover"
        >
          <span className="q-cite-pop-head">
            {!isDocument && (
              <img
                src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${encodeURIComponent(href)}`}
                width={14}
                height={14}
                alt=""
                className="rounded-sm shrink-0 bg-white"
              />
            )}
            <span className="q-cite-pop-domain">{isDocument ? 'Your Document' : domain}</span>
            <span className="q-cite-pop-tier">
              {trust.verified && (
                <img
                  src="/brand/qknows/verified.webp"
                  width={11}
                  height={11}
                  alt=""
                />
              )}
              {trust.label}
            </span>
          </span>
          <span className="q-cite-pop-title">{displayTitle}</span>
          {publishedAt && (
            <span className="q-cite-pop-date">Published · {publishedAt.slice(0, 10)}</span>
          )}
          {excerpt && <span className="q-cite-pop-excerpt">“{excerpt}”</span>}
        </span>
      )}
    </span>
  );
};

export default Citation;

'use client';

import { validSourceLink } from '@/lib/searchNotes';
import { attachmentURL } from '@/lib/uploads/formats';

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
  if (!validSourceLink(href)) return <span>{children}</span>;
  const domain = getDomainLabel(href);
  const isDocument = href.startsWith('file_id://');
  const tooltip = isDocument
    ? title || 'Attached document'
    : title
      ? `${title} (${domain})`
      : domain;

  return (
    <a
      href={attachmentURL(href)}
      target="_blank"
      rel="noopener noreferrer"
      title={tooltip}
      className="pplx-citation inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 ml-1 -translate-y-[1px] rounded-full bg-light-200/90 dark:bg-[#383838] text-[10.5px] font-semibold text-pplx-ink/75 dark:text-pplx-offwhite/80 hover:bg-pplx-teal dark:hover:bg-pplx-cyan hover:text-white dark:hover:text-[#171717] transition-colors duration-150 no-underline align-baseline leading-none"
    >
      {children}
    </a>
  );
};

export default Citation;

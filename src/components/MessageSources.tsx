'use client';

/* eslint-disable @next/next/no-img-element */
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  Transition,
  TransitionChild,
} from '@headlessui/react';
import { ExternalLink, File, ShieldCheck, X } from '@/components/brand/Icons';
import { Fragment, useState } from 'react';
import { Chunk } from '@/lib/types';
import { classifySourceTrust } from '@/lib/trustScore';
import { TrustTierBadge } from './EvidenceVerifier';

const getDomainName = (url: string) => {
  if (!url || url.includes('file_id://')) return 'Uploaded File';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url.replace(/.+\/\/|www\.|\..+/g, '');
  }
};

function formatShortDate(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const ts = Date.parse(raw);
  if (!Number.isFinite(ts)) return raw.slice(0, 12);
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

const MessageSources = ({
  sources,
  onOpenAllSources,
}: {
  sources: Chunk[];
  onOpenAllSources?: () => void;
}) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [hoveredTrust, setHoveredTrust] = useState<number | null>(null);

  const closeModal = () => {
    setIsDialogOpen(false);
    document.body.classList.remove('overflow-hidden-scrollable');
  };

  const openModal = () => {
    setIsDialogOpen(true);
    document.body.classList.add('overflow-hidden-scrollable');
  };

  const visibleCount = sources.length > 4 ? 3 : sources.length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
      {sources.slice(0, visibleCount).map((source, i) => {
        const url = source.metadata.url || '';
        const isFile = url.includes('file_id://');
        const thumb =
          typeof source.metadata.thumbnail === 'string'
            ? source.metadata.thumbnail
            : typeof source.metadata.img_src === 'string'
              ? source.metadata.img_src
              : '';
        const trust = classifySourceTrust(url);
        const shortDate = formatShortDate(source.metadata.publishedAt);
        const domain = getDomainName(url);

        return (
          <div
            key={i}
            className="relative group bg-white dark:bg-[#2a2a2a] hover:bg-light-secondary/80 dark:hover:bg-[#343434] border border-light-200 dark:border-dark-200 hover:border-pplx-teal/40 dark:hover:border-pplx-cyan/40 transition-all duration-150 rounded-xl p-2.5 flex flex-col justify-between gap-2 min-h-[96px]"
          >
            <a
              href={isFile ? undefined : url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-2.5 min-w-0"
            >
              {thumb && (
                <img
                  src={thumb}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => (e.currentTarget.hidden = true)}
                  className="w-12 h-12 rounded-lg object-cover shrink-0 border border-light-200/70 dark:border-dark-200/70"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 mb-1 min-w-0">
                  {isFile ? (
                    <File size={12} className="text-pplx-teal dark:text-pplx-cyan shrink-0" />
                  ) : (
                    <img
                      src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${encodeURIComponent(url)}`}
                      width={14}
                      height={14}
                      alt=""
                      className="rounded-sm h-3.5 w-3.5 shrink-0 bg-white"
                    />
                  )}
                  <span className="text-[11px] font-medium text-pplx-muted-light dark:text-pplx-muted-dark truncate">
                    {domain}
                  </span>
                  {shortDate && (
                    <span className="text-[10.5px] text-pplx-muted-light/80 dark:text-pplx-muted-dark/80 shrink-0">
                      · {shortDate}
                    </span>
                  )}
                </div>
                <p className="text-pplx-ink dark:text-pplx-offwhite text-[12.5px] font-medium leading-snug line-clamp-2 group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan transition-colors">
                  {source.metadata.title}
                </p>
              </div>
            </a>

            <div className="flex items-center justify-between gap-1.5 pt-0.5">
              <div
                className="relative"
                onMouseEnter={() => setHoveredTrust(i)}
                onMouseLeave={() => setHoveredTrust((cur) => (cur === i ? null : cur))}
              >
                <button
                  type="button"
                  onClick={() => setHoveredTrust((cur) => (cur === i ? null : i))}
                  className="text-left"
                  aria-label={`Source trust details for ${domain}`}
                >
                  <TrustTierBadge url={url} compact />
                </button>
                {hoveredTrust === i && (
                  <div className="q-trust-popover" role="tooltip">
                    <div className="q-trust-pop-head">
                      {trust.verified ? (
                        <img
                          src="/brand/qknows/verified.webp"
                          width={15}
                          height={15}
                          alt=""
                        />
                      ) : (
                        <ShieldCheck size={15} />
                      )}
                      <strong>
                        {trust.verified
                          ? `Verified · ${trust.label}`
                          : trust.tier === 'editorial'
                            ? 'Trusted Editorial'
                            : trust.label}
                      </strong>
                    </div>
                    <p>{trust.reason}</p>
                    <div className="q-trust-pop-foot">
                      {onOpenAllSources && (
                        <button
                          type="button"
                          onClick={() => {
                            setHoveredTrust(null);
                            onOpenAllSources();
                          }}
                        >
                          Inspect all {sources.length} sources
                        </button>
                      )}
                      {!isFile && (
                        <a href={url} target="_blank" rel="noopener noreferrer">
                          Open site ↗
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-light-secondary dark:bg-[#383838] text-[10px] font-semibold text-pplx-muted-light dark:text-pplx-muted-dark shrink-0">
                {i + 1}
              </span>
            </div>
          </div>
        );
      })}

      {sources.length > 4 && (
        <button
          type="button"
          onClick={openModal}
          className="group bg-white dark:bg-[#2a2a2a] hover:bg-light-secondary dark:hover:bg-[#343434] border border-light-200 dark:border-dark-200 hover:border-pplx-teal/40 dark:hover:border-pplx-cyan/40 transition-all duration-150 rounded-xl p-2.5 flex flex-col justify-between gap-2 text-left min-h-[96px]"
        >
          <div className="flex flex-row items-center -space-x-1">
            {sources.slice(3, 9).map((source, i) => {
              const isFile =
                source.metadata.url === 'File' ||
                source.metadata.url?.includes('file_id://');
              return isFile ? (
                <div
                  key={i}
                  className="bg-light-secondary dark:bg-dark-200 border border-white dark:border-[#2a2a2a] flex items-center justify-center w-5 h-5 rounded-full"
                >
                  <File size={10} className="text-pplx-teal dark:text-pplx-cyan" />
                </div>
              ) : (
                <img
                  key={i}
                  src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${encodeURIComponent(source.metadata.url || '')}`}
                  width={18}
                  height={18}
                  alt=""
                  className="rounded-full h-4.5 w-4.5 border border-white dark:border-[#2a2a2a] bg-white"
                />
              );
            })}
          </div>
          <div>
            <p className="text-[12.5px] font-semibold text-pplx-ink dark:text-pplx-offwhite group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan transition-colors">
              +{sources.length - 3} more sources
            </p>
            <p className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark">
              {sources.length} live sources indexed
            </p>
          </div>
        </button>
      )}

      <Transition appear show={isDialogOpen} as={Fragment}>
        <Dialog as="div" className="relative z-50" onClose={closeModal}>
          <DialogBackdrop className="fixed inset-0 bg-black/50 backdrop-blur-sm" />
          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4">
              <TransitionChild
                as={Fragment}
                enter="ease-out duration-150"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-100"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <DialogPanel className="w-full max-w-2xl transform rounded-2xl bg-light-primary dark:bg-[#242424] border border-light-200 dark:border-dark-200 p-5 text-left shadow-2xl transition-all">
                  <div className="flex items-center justify-between pb-3 border-b border-light-200 dark:border-dark-200">
                    <div>
                      <DialogTitle className="text-[16px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                        All Live Sources ({sources.length})
                      </DialogTitle>
                      <p className="text-[11.5px] text-pplx-muted-light dark:text-pplx-muted-dark">
                        Real-time web, news, academic &amp; primary references with verified authority tiers
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={closeModal}
                      className="p-1.5 rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-secondary dark:hover:bg-[#383838] transition-colors"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <div className="space-y-2 overflow-y-auto max-h-[65vh] mt-3 pr-1">
                    {sources.map((source, i) => {
                      const url = source.metadata.url || '';
                      const isFile =
                        url === 'File' || url.includes('file_id://');
                      const trust = classifySourceTrust(url);
                      const shortDate = formatShortDate(source.metadata.publishedAt);
                      return (
                        <a
                          key={i}
                          href={isFile ? undefined : url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex flex-col gap-1.5 p-3 rounded-xl bg-white dark:bg-[#1c1c1c] hover:bg-light-secondary dark:hover:bg-[#303030] border border-light-200 dark:border-dark-200 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-wrap">
                              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-light-secondary dark:bg-[#383838] text-[10.5px] font-semibold text-pplx-muted-light dark:text-pplx-muted-dark shrink-0">
                                {i + 1}
                              </span>
                              {isFile ? (
                                <File size={13} className="text-pplx-teal shrink-0" />
                              ) : (
                                <img
                                  src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${encodeURIComponent(url)}`}
                                  width={14}
                                  height={14}
                                  alt=""
                                  className="rounded-sm h-3.5 w-3.5 shrink-0 bg-white"
                                />
                              )}
                              <span className="text-[11.5px] text-pplx-muted-light dark:text-pplx-muted-dark truncate">
                                {getDomainName(url)}
                              </span>
                              {shortDate && (
                                <span className="text-[10.5px] text-pplx-muted-light/80 dark:text-pplx-muted-dark/80">
                                  · {shortDate}
                                </span>
                              )}
                              <TrustTierBadge url={url} compact />
                            </div>
                            <ExternalLink
                              size={12}
                              className="text-pplx-muted-light dark:text-pplx-muted-dark opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                            />
                          </div>
                          <p className="text-[13px] font-medium text-pplx-ink dark:text-pplx-offwhite group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan transition-colors line-clamp-2">
                            {source.metadata.title}
                          </p>
                          <p className="text-[11px] text-pplx-muted-light/90 dark:text-pplx-muted-dark/90">
                            {trust.reason}
                          </p>
                          {source.content && (
                            <p className="text-[12px] text-pplx-muted-light dark:text-pplx-muted-dark line-clamp-2 leading-relaxed">
                              {source.content}
                            </p>
                          )}
                        </a>
                      );
                    })}
                  </div>
                </DialogPanel>
              </TransitionChild>
            </div>
          </div>
        </Dialog>
      </Transition>
    </div>
  );
};

export default MessageSources;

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
import { ExternalLink, File, X } from '@/components/brand/Icons';
import { Fragment, useState } from 'react';
import { Chunk } from '@/lib/types';
import { TrustTierBadge } from './EvidenceVerifier';

const getDomainName = (url: string) => {
  if (!url || url.includes('file_id://')) return 'Uploaded File';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url.replace(/.+\/\/|www\.|\..+/g, '');
  }
};

const MessageSources = ({ sources }: { sources: Chunk[] }) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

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
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {sources.slice(0, visibleCount).map((source, i) => {
        const isFile = source.metadata.url?.includes('file_id://');
        return (
          <a
            key={i}
            href={isFile ? undefined : source.metadata.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group bg-white dark:bg-[#303030] hover:bg-light-secondary dark:hover:bg-[#383838] border border-light-200 dark:border-dark-200 hover:border-light-300 dark:hover:border-dark-300 transition-all duration-150 rounded-xl p-2.5 flex flex-col justify-between gap-2 min-h-[82px]"
          >
            <p className="text-pplx-ink dark:text-pplx-offwhite text-[12px] font-medium leading-snug line-clamp-2 group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan transition-colors">
              {source.metadata.title}
            </p>
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-row items-center justify-between gap-1.5">
                <div className="flex flex-row items-center gap-1.5 min-w-0">
                  {isFile ? (
                    <div className="bg-light-secondary dark:bg-dark-200 flex items-center justify-center w-4 h-4 rounded-full shrink-0">
                      <File size={10} className="text-pplx-teal dark:text-pplx-cyan" />
                    </div>
                  ) : (
                    <img
                      src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${source.metadata.url}`}
                      width={14}
                      height={14}
                      alt=""
                      className="rounded-full h-3.5 w-3.5 shrink-0"
                    />
                  )}
                  <p className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark truncate">
                    {getDomainName(source.metadata.url)}
                  </p>
                </div>
                <span className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-light-secondary dark:bg-[#383838] text-[10px] font-medium text-pplx-muted-light dark:text-pplx-muted-dark shrink-0">
                  {i + 1}
                </span>
              </div>
              <div>
                <TrustTierBadge url={source.metadata.url} compact />
              </div>
            </div>
          </a>
        );
      })}

      {sources.length > 4 && (
        <button
          type="button"
          onClick={openModal}
          className="group bg-white dark:bg-[#303030] hover:bg-light-secondary dark:hover:bg-[#383838] border border-light-200 dark:border-dark-200 hover:border-light-300 dark:hover:border-dark-300 transition-all duration-150 rounded-xl p-2.5 flex flex-col justify-between gap-2 text-left min-h-[82px]"
        >
          <div className="flex flex-row items-center -space-x-1">
            {sources.slice(3, 7).map((source, i) => {
              const isFile =
                source.metadata.url === 'File' ||
                source.metadata.url?.includes('file_id://');
              return isFile ? (
                <div
                  key={i}
                  className="bg-light-secondary dark:bg-dark-200 border border-white dark:border-[#303030] flex items-center justify-center w-5 h-5 rounded-full"
                >
                  <File size={10} className="text-pplx-teal dark:text-pplx-cyan" />
                </div>
              ) : (
                <img
                  key={i}
                  src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${source.metadata.url}`}
                  width={18}
                  height={18}
                  alt=""
                  className="rounded-full h-4 w-4 border border-white dark:border-[#303030] bg-white"
                />
              );
            })}
          </div>
          <p className="text-[12px] font-medium text-pplx-muted-light dark:text-pplx-muted-dark group-hover:text-pplx-ink dark:group-hover:text-pplx-offwhite transition-colors">
            +{sources.length - 3} more sources
          </p>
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
                <DialogPanel className="w-full max-w-lg transform rounded-2xl bg-light-primary dark:bg-[#303030] border border-light-200 dark:border-dark-200 p-5 text-left shadow-2xl transition-all">
                  <div className="flex items-center justify-between pb-3 border-b border-light-200 dark:border-dark-200">
                    <DialogTitle className="text-[16px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                      Sources ({sources.length})
                    </DialogTitle>
                    <button
                      type="button"
                      onClick={closeModal}
                      className="p-1.5 rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-secondary dark:hover:bg-[#383838] transition-colors"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <div className="space-y-2 overflow-y-auto max-h-[60vh] mt-3 pr-1">
                    {sources.map((source, i) => {
                      const isFile =
                        source.metadata.url === 'File' ||
                        source.metadata.url?.includes('file_id://');
                      return (
                        <a
                          key={i}
                          href={isFile ? undefined : source.metadata.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex flex-col gap-1.5 p-3 rounded-xl bg-white dark:bg-[#212121] hover:bg-light-secondary dark:hover:bg-[#383838] border border-light-200 dark:border-dark-200 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-light-secondary dark:bg-[#383838] text-[10.5px] font-semibold text-pplx-muted-light dark:text-pplx-muted-dark shrink-0">
                                {i + 1}
                              </span>
                              {isFile ? (
                                <File size={13} className="text-pplx-teal shrink-0" />
                              ) : (
                                <img
                                  src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${source.metadata.url}`}
                                  width={14}
                                  height={14}
                                  alt=""
                                  className="rounded-full h-3.5 w-3.5 shrink-0"
                                />
                              )}
                              <span className="text-[11.5px] text-pplx-muted-light dark:text-pplx-muted-dark truncate">
                                {getDomainName(source.metadata.url)}
                              </span>
                              <TrustTierBadge url={source.metadata.url} compact />
                            </div>
                            <ExternalLink
                              size={12}
                              className="text-pplx-muted-light dark:text-pplx-muted-dark opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                            />
                          </div>
                          <p className="text-[13px] font-medium text-pplx-ink dark:text-pplx-offwhite group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan transition-colors line-clamp-2">
                            {source.metadata.title}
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

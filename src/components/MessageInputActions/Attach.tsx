'use client';

import { accountStorage } from '@/lib/account/browser';
import { cn } from '@/lib/utils';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { File, LoaderCircle, Paperclip, Plus, Trash } from 'lucide-react';
import { useRef, useState } from 'react';
import { useChat } from '@/lib/hooks/useChat';
import { AnimatePresence } from 'motion/react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

const Attach = () => {
  const { files, setFiles, setFileIds, fileIds } = useChat();
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (!selectedFiles?.length) return;

    setLoading(true);
    try {
      const data = new FormData();
      for (let i = 0; i < selectedFiles.length; i++) {
        data.append('files', selectedFiles[i]);
      }

      const embeddingModelProvider = accountStorage.getItem(
        'embeddingModelProviderId',
      );
      const embeddingModel = accountStorage.getItem('embeddingModelKey');

      if (!embeddingModelProvider || !embeddingModel) {
        throw new Error('Please select an embedding model before uploading.');
      }

      data.append('embedding_model_provider_id', embeddingModelProvider);
      data.append('embedding_model_key', embeddingModel);

      const res = await fetch(`/api/uploads`, {
        method: 'POST',
        body: data,
      });

      const resData = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(resData.message || 'Failed to upload file(s).');
      }
      if (!Array.isArray(resData.files)) {
        throw new Error('Invalid upload response from server.');
      }

      setFiles([...files, ...resData.files]);
      setFileIds([
        ...fileIds,
        ...resData.files.map((file: any) => file.fileId),
      ]);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload file(s).');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  return loading ? (
    <div className="flex items-center justify-center h-8 w-8 rounded-lg">
      <LoaderCircle
        size={15}
        className="text-pplx-teal dark:text-pplx-cyan animate-spin"
      />
    </div>
  ) : files.length > 0 ? (
    <Popover className="relative">
      {({ open }) => (
        <>
          <PopoverButton
            type="button"
            title="Attached files"
            className="inline-flex items-center gap-1 h-8 px-2 rounded-lg bg-pplx-teal/10 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan hover:bg-pplx-teal/20 dark:hover:bg-pplx-cyan/25 focus:outline-none transition-colors text-xs font-medium"
          >
            <File size={14} />
            <span>{files.length}</span>
          </PopoverButton>
          <AnimatePresence>
            {open && (
              <PopoverPanel
                className="absolute z-30 mt-2 w-64 md:w-[320px] right-0"
                static
              >
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ duration: 0.12, ease: 'easeOut' }}
                  className="origin-top-right bg-white dark:bg-[#303030] border rounded-xl border-light-200 dark:border-dark-200 w-full max-h-[240px] overflow-y-auto flex flex-col shadow-xl shadow-black/10 dark:shadow-black/40"
                >
                  <div className="flex flex-row items-center justify-between px-3.5 py-2.5 border-b border-light-200 dark:border-dark-200">
                    <h4 className="text-pplx-ink dark:text-pplx-offwhite font-medium text-xs">
                      Attached files ({files.length})
                    </h4>
                    <div className="flex flex-row items-center gap-3">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex flex-row items-center gap-1 text-pplx-teal dark:text-pplx-cyan hover:opacity-80 transition text-xs font-medium"
                      >
                        <input
                          type="file"
                          onChange={handleChange}
                          ref={fileInputRef}
                          accept=".pdf,.docx,.txt"
                          multiple
                          hidden
                        />
                        <Plus size={14} />
                        <span>Add</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFiles([]);
                          setFileIds([]);
                        }}
                        className="flex flex-row items-center gap-1 text-pplx-muted-light dark:text-pplx-muted-dark hover:text-red-500 transition text-xs"
                      >
                        <Trash size={13} />
                        <span>Clear</span>
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col divide-y divide-light-200/70 dark:divide-dark-200/70">
                    {files.map((file, i) => (
                      <div
                        key={i}
                        className="flex flex-row items-center gap-2.5 px-3.5 py-2.5"
                      >
                        <div className="bg-light-secondary dark:bg-[#383838] flex items-center justify-center w-8 h-8 rounded-lg shrink-0">
                          <File
                            size={14}
                            className="text-pplx-teal dark:text-pplx-cyan"
                          />
                        </div>
                        <p className="text-pplx-ink dark:text-pplx-offwhite text-xs truncate">
                          {file.fileName}
                        </p>
                      </div>
                    ))}
                  </div>
                </motion.div>
              </PopoverPanel>
            )}
          </AnimatePresence>
        </>
      )}
    </Popover>
  ) : (
    <button
      type="button"
      title="Attach PDF, DOCX, or TXT"
      onClick={() => fileInputRef.current?.click()}
      className={cn(
        'flex items-center justify-center h-8 w-8 rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-secondary dark:hover:bg-[#383838] hover:text-pplx-ink dark:hover:text-pplx-offwhite focus:outline-none active:scale-95 transition-all duration-150',
      )}
    >
      <input
        type="file"
        onChange={handleChange}
        ref={fileInputRef}
        accept=".pdf,.docx,.txt"
        multiple
        hidden
      />
      <Paperclip size={15.5} />
    </button>
  );
};

export default Attach;

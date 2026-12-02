'use client';

import { Trash2 } from '@/components/brand/Icons';
import {
  Description,
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  Transition,
  TransitionChild,
} from '@headlessui/react';
import { Fragment, useState } from 'react';
import { toast } from 'sonner';
import { Chat } from '@/app/library/page';

const DeleteChat = ({
  chatId,
  chats,
  setChats,
  redirect = false,
}: {
  chatId: string;
  chats: Chat[];
  setChats: (chats: Chat[]) => void;
  redirect?: boolean;
}) => {
  const [confirmationDialogOpen, setConfirmationDialogOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/chats/${chatId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (res.status !== 200) {
        throw new Error('Failed to delete thread');
      }

      const newChats = chats.filter((chat) => chat.id !== chatId);
      setChats(newChats);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('chats-updated'));
      }

      if (redirect) {
        window.location.href = '/';
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setConfirmationDialogOpen(false);
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        title="Delete thread"
        onClick={() => setConfirmationDialogOpen(true)}
        className="p-1.5 rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:text-red-500 dark:hover:text-red-400 hover:bg-light-secondary dark:hover:bg-[#383838] transition-colors"
      >
        <Trash2 size={15.5} />
      </button>
      <Transition appear show={confirmationDialogOpen} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50"
          onClose={() => {
            if (!loading) setConfirmationDialogOpen(false);
          }}
        >
          <DialogBackdrop className="fixed inset-0 bg-black/50 backdrop-blur-sm" />
          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4 text-center">
              <TransitionChild
                as={Fragment}
                enter="ease-out duration-150"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-100"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <DialogPanel className="w-full max-w-md transform rounded-2xl bg-light-primary dark:bg-[#303030] border border-light-200 dark:border-dark-200 p-6 text-left align-middle shadow-2xl transition-all">
                  <DialogTitle className="text-[16px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                    Delete thread
                  </DialogTitle>
                  <Description className="text-[13.5px] text-pplx-muted-light dark:text-pplx-muted-dark mt-2">
                    Are you sure you want to permanently delete this thread? This
                    action cannot be undone.
                  </Description>
                  <div className="flex flex-row items-center justify-end gap-2.5 mt-6">
                    <button
                      type="button"
                      onClick={() => {
                        if (!loading) setConfirmationDialogOpen(false);
                      }}
                      className="px-3.5 py-2 rounded-lg text-[13px] font-medium border border-light-200 dark:border-dark-200 text-pplx-ink dark:text-pplx-offwhite hover:bg-light-secondary dark:hover:bg-[#383838] transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleDelete}
                      className="px-3.5 py-2 rounded-lg text-[13px] font-medium bg-red-500 text-white hover:bg-red-600 disabled:opacity-60 transition-colors"
                    >
                      {loading ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </DialogPanel>
              </TransitionChild>
            </div>
          </div>
        </Dialog>
      </Transition>
    </>
  );
};

export default DeleteChat;

'use client';

import { RefreshCw } from '@/components/brand/Icons';

const Rewrite = ({
  rewrite,
  messageId,
}: {
  rewrite: (messageId: string) => void;
  messageId: string;
}) => {
  return (
    <button
      type="button"
      onClick={() => rewrite(messageId)}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-pplx-muted-light dark:text-pplx-muted-dark rounded-lg hover:bg-light-secondary dark:hover:bg-[#383838] hover:text-pplx-ink dark:hover:text-pplx-offwhite transition-colors text-xs font-medium"
    >
      <RefreshCw size={13.5} />
      <span>Rewrite</span>
    </button>
  );
};

export default Rewrite;

'use client';

import { Settings } from '@/components/brand/Icons';
import { useState } from 'react';
import SettingsDialogue from './SettingsDialogue';
import { AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

const SettingsButton = ({ collapsed = false }: { collapsed?: boolean }) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);

  return (
    <>
      <button
        type="button"
        title="Settings"
        onClick={() => setIsOpen(true)}
        className={cn(
          'flex items-center rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite hover:bg-light-200/60 dark:hover:bg-[#383838] transition-colors cursor-pointer',
          collapsed
            ? 'justify-center p-2.5'
            : 'gap-3 px-3 py-2 text-[13px] w-full',
        )}
      >
        <Settings size={17} />
        {!collapsed && <span>Settings</span>}
      </button>
      <AnimatePresence>
        {isOpen && <SettingsDialogue isOpen={isOpen} setIsOpen={setIsOpen} />}
      </AnimatePresence>
    </>
  );
};

export default SettingsButton;

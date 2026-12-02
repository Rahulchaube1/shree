'use client';

import { Settings } from '@/components/brand/Icons';
import { useState } from 'react';
import SettingsDialogue from './SettingsDialogue';
import { AnimatePresence } from 'framer-motion';

const SettingsButtonMobile = () => {
  const [isOpen, setIsOpen] = useState<boolean>(false);

  return (
    <>
      <button
        type="button"
        aria-label="Settings"
        className="lg:hidden p-2 rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite hover:bg-light-secondary dark:hover:bg-dark-secondary transition-colors"
        onClick={() => setIsOpen(true)}
      >
        <Settings size={18} />
      </button>
      <AnimatePresence>
        {isOpen && <SettingsDialogue isOpen={isOpen} setIsOpen={setIsOpen} />}
      </AnimatePresence>
    </>
  );
};

export default SettingsButtonMobile;

'use client';

import { Check, Copy } from '@/components/brand/Icons';
import React, { useEffect, useMemo, useState } from 'react';
import { useTheme } from 'next-themes';
import SyntaxHighlighter from 'react-syntax-highlighter';
import darkTheme from './CodeBlockDarkTheme';
import lightTheme from './CodeBlockLightTheme';

const SyntaxHighlighterComponent =
  SyntaxHighlighter as unknown as React.ComponentType<any>;

const CodeBlock = ({
  language,
  children,
}: {
  language: string;
  children: React.ReactNode;
}) => {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const syntaxTheme = useMemo(() => {
    if (!mounted) return darkTheme;
    return resolvedTheme === 'dark' ? darkTheme : lightTheme;
  }, [mounted, resolvedTheme]);

  return (
    <div className="my-4 rounded-xl overflow-hidden border border-light-200 dark:border-dark-200 bg-light-secondary dark:bg-[#141515]">
      <div className="flex items-center justify-between px-3.5 py-2 bg-light-200/50 dark:bg-[#303030] border-b border-light-200 dark:border-dark-200">
        <span className="text-[11.5px] font-mono text-pplx-muted-light dark:text-pplx-muted-dark lowercase">
          {language || 'code'}
        </span>
        <button
          type="button"
          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite transition-colors"
          onClick={() => {
            navigator.clipboard.writeText(children as string);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }}
        >
          {copied ? (
            <>
              <Check size={13} className="text-pplx-teal dark:text-pplx-cyan" />
              <span className="text-pplx-teal dark:text-pplx-cyan">Copied</span>
            </>
          ) : (
            <>
              <Copy size={13} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <SyntaxHighlighterComponent
        language={language}
        style={syntaxTheme}
        customStyle={{
          margin: 0,
          borderRadius: 0,
          border: 'none',
          fontSize: '13px',
          lineHeight: '1.6',
          padding: '0.9rem 1rem',
        }}
      >
        {children as string}
      </SyntaxHighlighterComponent>
    </div>
  );
};

export default CodeBlock;

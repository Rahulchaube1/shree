'use client';

/* eslint-disable @next/next/no-img-element */
import React from 'react';
import { cn } from '@/lib/utils';

export const QknowMark = ({
  size = 26,
  className,
}: {
  size?: number;
  className?: string;
}) => (
  <img
    src="/brand/everestq.webp"
    alt="EverestQ Qknow"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={cn('shrink-0 object-contain select-none', className)}
  />
);

export const QknowWordmark = ({
  collapsed = false,
  size = 'md',
  className,
}: {
  collapsed?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) => {
  const iconSize = size === 'lg' ? 38 : size === 'sm' ? 24 : 28;
  const textSize =
    size === 'lg'
      ? 'text-[30px]'
      : size === 'sm'
        ? 'text-[18px]'
        : 'text-[21px]';

  return (
    <div className={cn('inline-flex items-center gap-2 select-none', className)}>
      <QknowMark size={iconSize} />
      {!collapsed && (
        <span
          className={cn(
            'font-semibold tracking-[-0.03em] text-pplx-ink dark:text-pplx-offwhite leading-none',
            textSize,
          )}
        >
          EverestQ <small className="q-signature">Qknow</small>
        </span>
      )}
    </div>
  );
};

// Backwards-compatible aliases
export const PerplexityMark = QknowMark;
export const PerplexityWordmark = QknowWordmark;
export default QknowWordmark;

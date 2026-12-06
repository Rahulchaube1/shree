'use client';
import { useState } from 'react';
import { classifySource, extractDomain, faviconUrl } from '@/lib/sectors/trust';

export function SourceLogo({
  url,
  source,
  size = 18,
}: {
  url?: string;
  source?: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const domain = extractDomain(url, source);
  const src = faviconUrl(domain);
  const letter = (source || domain || '?').trim().charAt(0).toUpperCase();

  if (!src || failed) {
    return (
      <span
        className="qs-logo-fallback"
        style={{ width: size, height: size, fontSize: Math.max(9, size - 7) }}
        aria-hidden="true"
      >
        {letter}
      </span>
    );
  }
  return (
    <img
      className="qs-source-logo"
      src={src}
      width={size}
      height={size}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

export function VerifiedBadge({
  url,
  source,
  compact = false,
  checkable = false,
}: {
  url?: string;
  source?: string;
  compact?: boolean;
  checkable?: boolean;
}) {
  const meta = classifySource(url, source);
  if (meta.verified) {
    return (
      <span
        className={`qs-trust-badge qs-trust-${meta.tier}`}
        title={
          meta.note +
          (checkable ? ' Supports live cryptographic source re-check.' : '')
        }
      >
        <img
          src="/brand/qknows/verified.webp"
          width="14"
          height="14"
          alt=""
          aria-hidden="true"
        />
        {compact ? 'Verified' : meta.badge}
      </span>
    );
  }
  return (
    <span className="qs-trust-badge qs-trust-community" title={meta.note}>
      {compact ? 'Open data' : meta.badge}
    </span>
  );
}

export function SourceIdentity({
  url,
  source,
  compact = false,
  checkable = false,
}: {
  url?: string;
  source: string;
  compact?: boolean;
  checkable?: boolean;
}) {
  return (
    <span className="qs-source-identity">
      <SourceLogo url={url} source={source} size={18} />
      <span className="qs-attribution">{source}</span>
      <VerifiedBadge
        url={url}
        source={source}
        compact={compact}
        checkable={checkable}
      />
    </span>
  );
}

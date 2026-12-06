'use client';

/* eslint-disable @next/next/no-img-element */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  ExternalLink,
  MessageSquare,
  Play,
  ShoppingBag,
} from 'lucide-react';
import Lightbox from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';
import { accountStorage } from '@/lib/account/browser';
import type { VerticalKey } from '@/lib/verticalIntent';
import type { SourceTrustMeta } from '@/lib/trustScore';
import { TrustTierBadge } from './EvidenceVerifier';
import AnswerMapCard from './AnswerMapCard';

type NewsItem = {
  title: string;
  url: string;
  snippet: string;
  date: string;
  image: string;
  publisher: string;
  trust: SourceTrustMeta;
};

type WebItem = {
  title: string;
  url: string;
  snippet: string;
  date: string;
  domain: string;
  trust: SourceTrustMeta;
};

type ShortVideoItem = {
  title: string;
  url: string;
  thumbnail: string;
  iframe_src: string;
  channel: string;
};

type BookItem = {
  title: string;
  authors: string;
  url: string;
  image: string;
  price: string;
  rating: string;
  published: string;
  snippet: string;
  source: string;
};

type ShoppingItem = {
  title: string;
  url: string;
  snippet: string;
  price: string;
  merchant: string;
  trust: SourceTrustMeta;
};

type RecallItem = {
  title: string;
  date: string;
  url: string;
  hazard: string;
};

type ForumItem = {
  title: string;
  url: string;
  externalUrl: string;
  community: string;
  points: number;
  comments: number;
  author: string;
  date: string;
};

type PhotoItem = { url: string; img_src: string; title: string };
type VideoItem = { url: string; img_src: string; title: string; iframe_src: string };

export default function AnswerVerticals({
  type,
  query,
  placeQuery,
  chatHistory,
}: {
  type: VerticalKey;
  query: string;
  placeQuery?: string;
  chatHistory: [string, string][];
}) {
  const [loading, setLoading] = useState(true);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [shorts, setShorts] = useState<ShortVideoItem[]>([]);
  const [webResults, setWebResults] = useState<WebItem[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [books, setBooks] = useState<BookItem[]>([]);
  const [shopping, setShopping] = useState<ShoppingItem[]>([]);
  const [recalls, setRecalls] = useState<RecallItem[]>([]);
  const [forums, setForums] = useState<ForumItem[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [activeVideo, setActiveVideo] = useState<{ title: string; iframe_src: string } | null>(null);

  useEffect(() => {
    if (type === 'maps') {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setActiveVideo(null);

    async function load() {
      try {
        if (type === 'photos') {
          const res = await fetch('/api/images', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query,
              chatHistory,
              chatModel: {
                providerId: accountStorage.getItem('chatModelProviderId'),
                key: accountStorage.getItem('chatModelKey'),
              },
            }),
          });
          const data = res.ok ? await res.json() : {};
          if (!cancelled) setPhotos(Array.isArray(data.images) ? data.images : []);
          return;
        }
        if (type === 'videos') {
          const res = await fetch('/api/videos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query,
              chatHistory,
              chatModel: {
                providerId: accountStorage.getItem('chatModelProviderId'),
                key: accountStorage.getItem('chatModelKey'),
              },
            }),
          });
          const data = res.ok ? await res.json() : {};
          if (!cancelled) setVideos(Array.isArray(data.videos) ? data.videos : []);
          return;
        }
        const res = await fetch('/api/answer-verticals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type, q: query }),
        });
        const data = res.ok ? await res.json() : {};
        if (cancelled) return;
        if (type === 'news') setNews(Array.isArray(data.items) ? data.items : []);
        else if (type === 'web') setWebResults(Array.isArray(data.items) ? data.items : []);
        else if (type === 'short-videos') setShorts(Array.isArray(data.items) ? data.items : []);
        else if (type === 'books') setBooks(Array.isArray(data.items) ? data.items : []);
        else if (type === 'shopping') {
          setShopping(Array.isArray(data.items) ? data.items : []);
          setRecalls(Array.isArray(data.recalls) ? data.recalls : []);
        } else if (type === 'forums') setForums(Array.isArray(data.items) ? data.items : []);
      } catch {
        // graceful empty state
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [type, query, chatHistory]);

  if (type === 'maps') {
    return <AnswerMapCard placeQuery={placeQuery || query} />;
  }

  if (loading) {
    return (
      <div className="q-vert-grid" role="status" aria-label={`Loading ${type}`}>
        {[...Array(6)].map((_, i) => (
          <div key={i} className="q-vert-skeleton" />
        ))}
      </div>
    );
  }

  if (type === 'web') {
    if (!webResults.length) {
      return <p className="q-vert-empty">No web results found for “{query}”.</p>;
    }
    return (
      <div className="q-web-list">
        {webResults.map((item, idx) => (
          <article key={item.url + idx} className="q-web-item">
            <div className="q-news-meta">
              <img
                src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${encodeURIComponent(item.url)}`}
                width={15}
                height={15}
                alt=""
                className="rounded-sm bg-white shrink-0"
              />
              <span>{item.domain}</span>
              {item.date && <small>· {item.date.slice(0, 16)}</small>}
              <TrustTierBadge url={item.url} compact />
            </div>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="q-web-title"
            >
              {item.title}
            </a>
            {item.snippet && <p className="q-web-snippet">{item.snippet}</p>}
            <small className="q-web-reason">{item.trust.reason}</small>
          </article>
        ))}
      </div>
    );
  }

  if (type === 'short-videos') {
    if (!shorts.length) {
      return <p className="q-vert-empty">No short videos found for “{query}”.</p>;
    }
    return (
      <div className="space-y-3">
        {activeVideo?.iframe_src && (
          <div className="q-video-player">
            <div className="q-video-player-head">
              <strong>{activeVideo.title}</strong>
              <button type="button" onClick={() => setActiveVideo(null)}>
                Close player
              </button>
            </div>
            <iframe
              src={activeVideo.iframe_src}
              title={activeVideo.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}
        <div className="q-shorts-grid">
          {shorts.map((v, idx) => (
            <div key={v.url + idx} className="q-short-card">
              <button
                type="button"
                className="q-short-thumb"
                onClick={() =>
                  v.iframe_src
                    ? setActiveVideo(v)
                    : window.open(v.url, '_blank', 'noopener,noreferrer')
                }
              >
                <img src={v.thumbnail} alt={v.title} loading="lazy" />
                <span className="q-video-play">
                  <Play size={18} />
                </span>
              </button>
              <a href={v.url} target="_blank" rel="noopener noreferrer">
                <strong>{v.title}</strong>
                <small>{v.channel}</small>
              </a>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'photos') {
    if (!photos.length) {
      return <p className="q-vert-empty">No images found for “{query}”.</p>;
    }
    return (
      <>
        <div className="q-photo-grid">
          {photos.map((img, idx) => (
            <div key={img.img_src + idx} className="q-photo-card">
              <button
                type="button"
                className="q-photo-thumb"
                onClick={() => setLightboxIdx(idx)}
              >
                <img
                  src={img.img_src}
                  alt={img.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const card = e.currentTarget.closest('.q-photo-card') as HTMLElement | null;
                    if (card) card.hidden = true;
                  }}
                />
              </button>
              <a href={img.url} target="_blank" rel="noopener noreferrer">
                <span>{img.title}</span>
                <ExternalLink size={11} />
              </a>
            </div>
          ))}
        </div>
        {lightboxIdx !== null && (
          <Lightbox
            open
            index={lightboxIdx}
            close={() => setLightboxIdx(null)}
            slides={photos.map((p) => ({ src: p.img_src, alt: p.title }))}
          />
        )}
      </>
    );
  }

  if (type === 'videos') {
    if (!videos.length) {
      return <p className="q-vert-empty">No videos found for “{query}”.</p>;
    }
    return (
      <div className="space-y-3">
        {activeVideo?.iframe_src && (
          <div className="q-video-player">
            <div className="q-video-player-head">
              <strong>{activeVideo.title}</strong>
              <button type="button" onClick={() => setActiveVideo(null)}>
                Close player
              </button>
            </div>
            <iframe
              src={activeVideo.iframe_src}
              title={activeVideo.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}
        <div className="q-video-grid">
          {videos.map((v, idx) => (
            <div key={v.url + idx} className="q-video-card">
              <button
                type="button"
                className="q-video-thumb"
                onClick={() =>
                  v.iframe_src
                    ? setActiveVideo(v)
                    : window.open(v.url, '_blank', 'noopener,noreferrer')
                }
              >
                <img src={v.img_src} alt={v.title} loading="lazy" />
                <span className="q-video-play">
                  <Play size={18} />
                </span>
              </button>
              <a href={v.url} target="_blank" rel="noopener noreferrer">
                <span>{v.title}</span>
                <ExternalLink size={12} />
              </a>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'news') {
    if (!news.length) {
      return <p className="q-vert-empty">No recent news articles matched “{query}”.</p>;
    }
    return (
      <div className="q-news-grid">
        {news.map((item, idx) => (
          <a
            key={item.url + idx}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="q-news-card"
          >
            {item.image && (
              <img
                src={item.image}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(e) => (e.currentTarget.hidden = true)}
                className="q-news-photo"
              />
            )}
            <div className="q-news-body">
              <div className="q-news-meta">
                <img
                  src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${encodeURIComponent(item.url)}`}
                  width={14}
                  height={14}
                  alt=""
                  className="rounded-sm bg-white shrink-0"
                />
                <span>{item.publisher}</span>
                {item.date && <small>· {item.date.slice(0, 16)}</small>}
                <TrustTierBadge url={item.url} compact />
              </div>
              <h4>{item.title}</h4>
              {item.snippet && <p>{item.snippet}</p>}
            </div>
          </a>
        ))}
      </div>
    );
  }

  if (type === 'books') {
    if (!books.length) {
      return <p className="q-vert-empty">No books found for “{query}”.</p>;
    }
    return (
      <div className="q-book-grid">
        {books.map((b, idx) => (
          <a
            key={b.url + idx}
            href={b.url}
            target="_blank"
            rel="noopener noreferrer"
            className="q-book-card"
          >
            {b.image ? (
              <img
                src={b.image}
                alt={b.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="q-book-cover"
              />
            ) : (
              <div className="q-book-cover q-book-placeholder">
                <BookOpen size={22} />
              </div>
            )}
            <div className="q-book-body">
              <h4>{b.title}</h4>
              {b.authors && <small>{b.authors}</small>}
              <div className="q-book-tags">
                <span>{b.source}</span>
                {b.price && <span>{b.price}</span>}
                {b.rating && <span>★ {b.rating}</span>}
              </div>
              {b.snippet && <p>{b.snippet}</p>}
            </div>
          </a>
        ))}
      </div>
    );
  }

  if (type === 'shopping') {
    return (
      <div className="space-y-3">
        {recalls.length > 0 && (
          <div className="q-recall-banner">
            <div className="q-recall-head">
              <AlertTriangle size={15} />
              <strong>Official US CPSC Safety Recalls matching “{query}”</strong>
            </div>
            <ul>
              {recalls.map((r, i) => (
                <li key={i}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer">
                    {r.title} {r.date ? `(${r.date})` : ''} ↗
                  </a>
                  {r.hazard && <span> — {r.hazard}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="q-shop-grid">
          {shopping.map((item, idx) => (
            <a
              key={item.url + idx}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="q-shop-card"
            >
              <div className="q-news-meta">
                <img
                  src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${encodeURIComponent(item.url)}`}
                  width={14}
                  height={14}
                  alt=""
                  className="rounded-sm bg-white shrink-0"
                />
                <span>{item.merchant}</span>
                {item.price && <strong className="q-shop-price">{item.price}</strong>}
              </div>
              <h4>{item.title}</h4>
              {item.snippet && <p>{item.snippet}</p>}
            </a>
          ))}
        </div>
        <div className="q-shop-foot">
          <Link href={`/sectors/shopping?tool=product-recalls&q=${encodeURIComponent(query)}`}>
            <ShoppingBag size={13} /> Open full Shopping &amp; CPSC Safety Recall Desk →
          </Link>
        </div>
      </div>
    );
  }

  // forums
  if (!forums.length) {
    return <p className="q-vert-empty">No live forum discussions matched “{query}”.</p>;
  }
  return (
    <div className="q-forum-list">
      {forums.map((f, idx) => (
        <a
          key={f.url + idx}
          href={f.url}
          target="_blank"
          rel="noopener noreferrer"
          className="q-forum-card"
        >
          <div className="q-news-meta">
            <MessageSquare size={13} />
            <strong>{f.community}</strong>
            {f.author && <span>· {f.author}</span>}
            {f.date && <small>· {f.date}</small>}
          </div>
          <h4>{f.title}</h4>
          <div className="q-forum-stats">
            <span>▲ {f.points} points</span>
            <span>💬 {f.comments} replies</span>
          </div>
        </a>
      ))}
    </div>
  );
}

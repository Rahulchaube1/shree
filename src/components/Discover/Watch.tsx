'use client';
import { useEffect, useState } from 'react';
import { ExternalLink, Play, Clapperboard } from '@/components/brand/Icons';
import { liveNow, type Video, type WatchData } from '@/lib/discover/model';
import { absolute, Time, Photo } from './Story';
export default function Watch() {
  const [data, setData] = useState<WatchData | null>(null),
    [error, setError] = useState(''),
    [active, setActive] = useState(''),
    [revision, setRevision] = useState(0),
    [clock, setClock] = useState(Date.now);
  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    async function update() {
      if (running || document.hidden) return;
      running = true;
      try {
        const r = await fetch('/api/discover/watch', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!r.ok) throw Error();
        const next: WatchData = await r.json();
        if (!controller.signal.aborted) {
          setData(next);
          setError('');
          setClock(Date.now());
        }
      } catch {
        if (!controller.signal.aborted)
          setError('The broadcaster listings could not be refreshed.');
      } finally {
        running = false;
      }
    }
    void update();
    const timer = setInterval(update, 60000),
      tick = setInterval(() => setClock(Date.now()), 15000);
    document.addEventListener('visibilitychange', update);
    return () => {
      controller.abort();
      clearInterval(timer);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', update);
    };
  }, [revision]);
  const items = data?.items || [],
    selected = items.find((v) => v.id === active);
  const label = (v: Video) =>
    liveNow(v, clock)
      ? 'Live now'
      : v.status === 'video'
        ? 'Recorded report'
        : 'Channel';
  const rows = (videos: Video[]) => (
    <div className="dq-video-grid">
      {videos.map((v) => (
        <article key={v.id} className="dq-video">
          {v.thumbnail && <Photo url={v.thumbnail} />}
          <div className="dq-video-body">
            <div className="dq-by">
              <span className={liveNow(v, clock) ? 'dq-live' : ''}>
                {label(v)}
              </span>
              <b>{v.source}</b>
              {v.status === 'video' && <Time value={v.publishedAt} />}
            </div>
            <h3>{v.title}</h3>
            <p className="dq-note">
              {v.status === 'live' && !liveNow(v, clock)
                ? 'Open the broadcaster to check the current programme.'
                : v.evidence}
            </p>
            {v.embed && (v.status !== 'live' || liveNow(v, clock)) ? (
              <button className="dq-button" onClick={() => setActive(v.id)}>
                <Play size={17} />
                Watch here
              </button>
            ) : (
              <a
                href={v.url}
                target="_blank"
                rel="noreferrer"
                className="dq-button"
              >
                Watch on {v.source}
                <ExternalLink size={14} />
              </a>
            )}
          </div>
        </article>
      ))}
    </div>
  );
  return (
    <section className="dq-watch">
      <div className="dq-section-head">
        <h2>Watch the news</h2>
        <button className="dq-button" onClick={() => setRevision((i) => i + 1)}>
          Refresh listings
        </button>
      </div>
      <p className="dq-note">
        {data
          ? 'Broadcast listings checked ' + absolute(data.checkedAt) + '. '
          : ''}
        Live labels use the broadcaster’s published schedule.
      </p>
      {error && (
        <p role="alert" className="dq-notice">
          {error}
        </p>
      )}
      {data?.unavailable.length ? (
        <p className="dq-notice">
          Updates unavailable from {data.unavailable.join(', ')}.
        </p>
      ) : null}
      {!data && !error && <p role="status">Checking broadcasters…</p>}
      {selected?.embed && (
        <section
          className="dq-player"
          aria-label="Video player"
          ref={(el) => {
            if (el && !el.dataset.shown) {
              el.dataset.shown = 'yes';
              el.scrollIntoView({ block: 'nearest' });
            }
          }}
        >
          <div className="dq-section-head">
            <h3>{selected.title}</h3>
            <button className="dq-button" onClick={() => setActive('')}>
              Close player
            </button>
          </div>
          <iframe
            key={selected.id}
            title={selected.title}
            src={selected.embed}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
          <a href={selected.url} target="_blank" rel="noreferrer">
            {selected.status === 'video'
              ? 'Open original video'
              : 'Open on ' + selected.source}{' '}
            <ExternalLink size={14} />
          </a>
        </section>
      )}
      {items.some((v) => v.status !== 'video') && (
        <>
          <h3 className="dq-watch-label">
            <Clapperboard size={22} /> News channels
          </h3>
          {rows(items.filter((v) => v.status !== 'video'))}
        </>
      )}
      {items.some((v) => v.status === 'video') && (
        <>
          <h3 className="dq-watch-label">Recent video reports</h3>
          {rows(items.filter((v) => v.status === 'video'))}
        </>
      )}
    </section>
  );
}

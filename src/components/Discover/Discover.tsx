'use client';
import { useSearchParams } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { toast } from 'sonner';
import {
  Bookmark,
  BookOpen,
  Clock,
  Compass,
  Globe,
  RefreshCw,
  Search,
  Sliders,
  VideoIcon,
} from '@/components/brand/Icons';
import {
  editions,
  topics,
  views,
  emptyProfile,
  readingOrder,
  type Profile,
  type View,
  type Edition,
  type Topic,
  type Article,
} from '@/lib/discover/model';
import { Coverage, Story, absolute, type Change } from './Story';
import Preferences from './Preferences';
import Watch from './Watch';
import { useNews } from './useNews';
import './discover.css';
const entryViews = Object.entries(views) as [View, string][],
  entryTopics = Object.entries(topics) as [Topic, string][];
type Nav = {
  view?: View;
  edition?: Edition;
  topic?: string;
  q?: string;
  place?: string;
  hours?: string;
};
const navIcons = {
  watch: VideoIcon,
  saved: Bookmark,
  local: Globe,
  'fact-checks': BookOpen,
} as const;
export default function Discover() {
  const params = useSearchParams(),
    raw = params.toString();
  const [p, setProfile] = useState<Profile>(emptyProfile),
    [ready, setReady] = useState(false),
    [profileError, setProfileError] = useState(''),
    [loadID, setLoadID] = useState(0);
  const [busy, setBusy] = useState(false),
    mutating = useRef(false),
    [prefOpen, setPrefOpen] = useState(false),
    [detail, setDetail] = useState<Article | null>(null);
  const [sort, setSort] = useState<'briefing' | 'latest'>('briefing'),
    [limit, setLimit] = useState(12);
  const view = Object.hasOwn(views, params.get('view') || '')
    ? (params.get('view') as View)
    : 'for-you';
  const edition = Object.hasOwn(editions, params.get('edition') || '')
    ? (params.get('edition') as Edition)
    : p.edition;
  const topic = Object.hasOwn(topics, params.get('topic') || '')
    ? (params.get('topic') as Topic)
    : undefined;
  const query = (params.get('q') || '').trim().slice(0, 100),
    place = (params.get('place') || p.places[0] || '').trim().slice(0, 70);
  const [search, setSearch] = useState(query),
    [placeInput, setPlaceInput] = useState(place);
  const followCount = p.topics.length + p.terms.length + p.outlets.length;
  const personal = view === 'for-you' || view === 'following',
    editional = personal || view === 'headlines';
  const href = (next: Nav) => {
    const u = new URLSearchParams(raw);
    for (const [k, v] of Object.entries(next)) {
      if (v) u.set(k, v);
      else u.delete(k);
    }
    return '/discover' + (u.size ? '?' + u.toString() : '');
  };
  function go(next: Nav) {
    window.history.pushState(null, '', href(next));
  }
  function link(e: MouseEvent<HTMLAnchorElement>, next: Nav) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
      return;
    e.preventDefault();
    go(next);
  }
  useEffect(() => {
    setSearch(query);
    setPlaceInput(place);
    setLimit(12);
    setDetail(null);
  }, [raw, query, place]);
  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      try {
        const r = await fetch('/api/discover/preferences', {
          cache: 'no-store',
          signal: ac.signal,
        });
        if (!r.ok) throw Error();
        const next = await r.json();
        if (!ac.signal.aborted) {
          setProfile(next);
          setProfileError('');
        }
      } catch {
        if (!ac.signal.aborted)
          setProfileError('Your reading preferences could not be loaded.');
      } finally {
        if (!ac.signal.aborted) setReady(true);
      }
    })();
    return () => ac.abort();
  }, [loadID]);
  const change: Change = useCallback(async (input) => {
    if (mutating.current) return false;
    mutating.current = true;
    setBusy(true);
    try {
      const r = await fetch('/api/discover/preferences', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        }),
        next = await r.json();
      if (!r.ok)
        throw Error(
          next.message || 'Your reading preferences could not be saved.',
        );
      setProfile(next);
      setProfileError('');
      return true;
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not save your change.',
      );
      return false;
    } finally {
      mutating.current = false;
      setBusy(false);
    }
  }, []);
  const feedKey = useMemo(() => {
    if (
      view === 'saved' ||
      view === 'watch' ||
      (view === 'local' && !place) ||
      (view === 'following' && !followCount) ||
      (!ready && personal)
    )
      return null;
    const data = new URLSearchParams({ edition, view });
    if (topic && editional) data.set('topic', topic);
    if (query && editional) data.set('q', query);
    if (view === 'local') data.set('place', place);
    if (personal && !topic && !query) {
      for (const t of new Set([
        ...p.topics,
        ...(view === 'for-you' && p.activity ? p.inferred : []),
      ]))
        data.append('beat', t);
      for (const outlet of p.outlets) data.append('outlet', outlet);
    }
    return data.toString();
  }, [
    view,
    place,
    edition,
    topic,
    editional,
    query,
    p,
    personal,
    ready,
    followCount,
  ]);
  const { feed, pending, loading, failure, refresh, apply } = useNews(feedKey);
  const hours = [6, 24, 72].includes(Number(params.get('hours')))
    ? Number(params.get('hours'))
    : 0;
  const articles = useMemo(
    () =>
      readingOrder(
        view === 'saved'
          ? p.saved
          : (feed?.blogs || []).filter(
              (a) =>
                !hours ||
                Date.now() - Date.parse(a.publishedAt || '') <= hours * 3600000,
            ),
        p,
        view,
        sort,
      ),
    [feed, p, view, sort, hours],
  );
  const counts = useMemo(() => {
    const counts: Partial<Record<Topic, number>> = {};
    for (const a of articles) counts[a.topic] = (counts[a.topic] || 0) + 1;
    return (Object.entries(counts) as [Topic, number][])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [articles]);
  const heading =
    query && editional
      ? 'Results for “' + query + '”'
      : topic && editional
        ? topics[topic]
        : view === 'for-you'
          ? followCount || p.activity
            ? 'Your briefing'
            : 'Today’s briefing'
          : view === 'local'
            ? place
              ? 'News near ' + place
              : 'Local news'
            : view === 'fact-checks'
              ? 'The fact-check desk'
              : view === 'saved'
                ? 'Your reading list'
                : view === 'following'
                  ? 'From your follows'
                  : 'Top headlines';
  const empty =
    view === 'saved'
      ? 'Save a story with the bookmark button to read it here.'
      : view === 'following' && !followCount
        ? 'Follow a topic or publisher, or add an interest to start your feed.'
        : view === 'following'
          ? 'No recent coverage matches your follows in this edition.'
          : view === 'local' && !place
            ? 'Choose a city or region to see its coverage.'
            : query
              ? 'No recent reports matched your search.'
              : 'There are no recent reports for this selection.';
  const editBusy = busy || !ready || Boolean(profileError);
  return (
    <div className="dq">
      <header className="dq-mast">
        <div className="dq-title">
          <img
            src="/brand/qknows/art/discover.webp"
            alt=""
            width={72}
            height={62}
          />
          <h1>Discover</h1>
        </div>
        <div className="dq-mast-actions">
          <label className="dq-edition">
            <Globe size={17} />
            <select
              aria-label="News edition"
              value={edition}
              onChange={(e) => {
                const selected = e.target.value as Edition;
                go({ edition: selected });
                if (!editBusy)
                  void change({ kind: 'preferences', edition: selected });
              }}
            >
              {Object.entries(editions).map(([k, v]) => (
                <option key={k} value={k}>
                  {v[0]}
                </option>
              ))}
            </select>
          </label>
          <button
            className="dq-button"
            disabled={editBusy}
            onClick={() => setPrefOpen(true)}
          >
            <Sliders size={18} />
            Preferences
          </button>
        </div>
      </header>
      <nav className="dq-nav" aria-label="Discover sections">
        {entryViews.map(([k, v]) => {
          const next = { view: k, q: '', topic: '', place: '' },
            Icon = navIcons[k as keyof typeof navIcons];
          return (
            <a
              key={k}
              href={href(next)}
              onClick={(e) => link(e, next)}
              aria-current={view === k ? 'page' : undefined}
            >
              {Icon && <Icon size={16} />} {v}
            </a>
          );
        })}
      </nav>
      {profileError && (
        <div role="alert" className="dq-notice">
          {profileError}{' '}
          <button onClick={() => setLoadID((i) => i + 1)}>
            Retry preferences
          </button>
        </div>
      )}
      {view === 'watch' ? (
        <Watch />
      ) : (
        <>
          {editional && (
            <div className="dq-tools">
              <form
                role="search"
                className="dq-search"
                onSubmit={(e) => {
                  e.preventDefault();
                  go({ view: 'headlines', q: search.trim(), topic: '' });
                }}
              >
                <Search size={18} />
                <input
                  type="search"
                  aria-label="Search current news"
                  placeholder="Search current news"
                  maxLength={100}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button aria-label="Search news" type="submit">
                  Search
                </button>
              </form>
              <div className="dq-beats" aria-label="Browse topics">
                {[
                  ['', 'All topics'],
                  ...entryTopics.filter(([k]) => k !== 'general'),
                ].map(([k, v]) => {
                  const next = { topic: k, q: '' };
                  return (
                    <a
                      href={href(next)}
                      key={k}
                      onClick={(e) => link(e, next)}
                      aria-current={
                        !query && (topic || '') === k ? 'true' : undefined
                      }
                    >
                      {v}
                    </a>
                  );
                })}
              </div>
            </div>
          )}
          {view === 'local' && (
            <section className="dq-local">
              <h2>Choose your area</h2>
              <form
                className="dq-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (placeInput.trim()) go({ place: placeInput.trim() });
                }}
              >
                <input
                  aria-label="City or region"
                  value={placeInput}
                  maxLength={70}
                  onChange={(e) => setPlaceInput(e.target.value)}
                  placeholder="City or region, e.g. Mumbai"
                />
                <button className="dq-button" disabled={!placeInput.trim()}>
                  Find local news
                </button>
              </form>
              <div className="dq-chips">
                {p.places.map((n) => (
                  <button
                    className="dq-chip"
                    key={n}
                    aria-pressed={n === place}
                    onClick={() => go({ place: n })}
                  >
                    {n}
                  </button>
                ))}
                {place && (
                  <button
                    className="dq-button"
                    disabled={editBusy}
                    onClick={() =>
                      change({
                        kind: 'place',
                        value: place,
                        on: !p.places.some(
                          (s) => s.toLowerCase() === place.toLowerCase(),
                        ),
                      })
                    }
                  >
                    {p.places.some(
                      (s) => s.toLowerCase() === place.toLowerCase(),
                    )
                      ? 'Unfollow this area'
                      : 'Follow this area'}
                  </button>
                )}
              </div>
            </section>
          )}
          <div className="dq-section-head">
            <div>
              {view === 'for-you' && (
                <div className="dq-dateline">
                  {new Date().toLocaleDateString(undefined, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })}
                </div>
              )}
              <h2>{heading}</h2>
            </div>
            <div className="dq-controls">
              {topic && editional && (
                <button
                  className="dq-button"
                  disabled={editBusy}
                  aria-pressed={p.topics.includes(topic)}
                  onClick={() =>
                    change({
                      kind: 'topic',
                      value: topic,
                      on: !p.topics.includes(topic),
                    })
                  }
                >
                  {p.topics.includes(topic)
                    ? 'Following topic'
                    : 'Follow topic'}
                </button>
              )}
              {feedKey && (
                <>
                  <select
                    aria-label="Publication time"
                    value={hours}
                    onChange={(e) =>
                      go({
                        hours: e.target.value === '0' ? '' : e.target.value,
                      })
                    }
                  >
                    <option value="0">Any time</option>
                    <option value="6">Last 6 hours</option>
                    <option value="24">Last 24 hours</option>
                    <option value="72">Last 3 days</option>
                  </select>
                  <select
                    aria-label="Sort stories"
                    value={sort}
                    onChange={(e) => setSort(e.target.value as typeof sort)}
                  >
                    <option value="briefing">Briefing</option>
                    <option value="latest">Latest first</option>
                  </select>
                  <button
                    className="dq-icon"
                    disabled={loading}
                    aria-label="Refresh news"
                    title="Refresh news"
                    onClick={refresh}
                  >
                    <RefreshCw size={18} />
                  </button>
                </>
              )}
            </div>
          </div>
          {view === 'fact-checks' && (
            <p className="dq-note">
              Recent investigations in English from Alt News, Full Fact and
              FactCheck.org. Open the original report for the evidence and
              verdict.
            </p>
          )}
          {feed && (
            <div className="dq-status">
              <Clock size={15} />
              <span>
                Checked{' '}
                <time
                  dateTime={feed.checkedAt}
                  title={absolute(feed.checkedAt)}
                >
                  {new Date(feed.checkedAt).toLocaleTimeString(undefined, {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
              </span>
              <span>·</span>
              <span>Updates every 90 seconds while open</span>
            </div>
          )}
          {feed && (feed.stale.length > 0 || feed.unavailable.length > 0) && (
            <p className="dq-notice">
              {feed.stale.length > 0 &&
                'Showing earlier results from ' + feed.stale.join(', ') + '. '}
              {feed.unavailable.length > 0 &&
                'Updates unavailable from ' + feed.unavailable.join(', ') + '.'}
            </p>
          )}
          {pending && (
            <button className="dq-update" onClick={apply}>
              Show updated stories ↑
            </button>
          )}
          {failure && (
            <p role="alert" className="dq-notice">
              {failure} <button onClick={refresh}>Retry news</button>
            </p>
          )}
          {!articles.length ? (
            !ready || loading ? (
              <div className="dq-loading" role="status">
                <Compass size={25} /> Gathering current reports…
              </div>
            ) : (
              !failure && (
                <div className="dq-empty">
                  <Compass size={32} />
                  <p>{empty}</p>
                  {view === 'following' && (
                    <button
                      className="dq-button"
                      disabled={editBusy}
                      onClick={() => setPrefOpen(true)}
                    >
                      Choose interests
                    </button>
                  )}
                </div>
              )
            )
          ) : (
            <>
              <div className="dq-front">
                <Story
                  lead
                  a={articles[0]}
                  view={view}
                  p={p}
                  busy={editBusy}
                  change={change}
                  open={() => setDetail(articles[0])}
                />
                <aside className="dq-rail">
                  {editional && !topic && !query && counts.length > 1 ? (
                    <>
                      <h3>In this edition</h3>
                      <p className="dq-note">Stories in your current feed</p>
                      <ul>
                        {counts.map(([k, n]) => {
                          const next = {
                            view: 'headlines' as View,
                            topic: k,
                            q: '',
                          };
                          return (
                            <li key={k}>
                              <a
                                href={href(next)}
                                onClick={(e) => link(e, next)}
                              >
                                {topics[k]} <span>{n}</span>
                              </a>
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  ) : (
                    <>
                      <h3>
                        {view === 'saved'
                          ? 'Saved stories'
                          : 'Publishers in this feed'}
                      </h3>
                      {view === 'saved' ? (
                        <p>
                          {articles.length}{' '}
                          {articles.length === 1 ? 'story' : 'stories'} in your
                          reading list.
                        </p>
                      ) : (
                        <ul>
                          {[...new Set(articles.map((a) => a.source))]
                            .slice(0, 5)
                            .map((n) => (
                              <li key={n}>{n}</li>
                            ))}
                        </ul>
                      )}
                    </>
                  )}
                </aside>
              </div>
              {articles.length > 1 && (
                <>
                  <h2 className="dq-more-title">
                    {view === 'saved' ? 'More saved stories' : 'More coverage'}
                  </h2>
                  <div className="dq-grid">
                    {articles.slice(1, limit).map((a) => (
                      <Story
                        key={a.id}
                        lead={false}
                        a={a}
                        view={view}
                        p={p}
                        busy={editBusy}
                        change={change}
                        open={() => setDetail(a)}
                      />
                    ))}
                  </div>
                </>
              )}
              {articles.length > limit && (
                <button
                  className="dq-button dq-more"
                  onClick={() => setLimit((v) => v + 12)}
                >
                  Show more stories
                </button>
              )}
            </>
          )}
        </>
      )}
      {prefOpen && (
        <Preferences
          p={p}
          change={change}
          busy={busy}
          close={() => setPrefOpen(false)}
        />
      )}
      {detail && (
        <Coverage
          a={detail}
          p={p}
          view={view}
          change={change}
          busy={editBusy}
          close={() => setDetail(null)}
        />
      )}
    </div>
  );
}

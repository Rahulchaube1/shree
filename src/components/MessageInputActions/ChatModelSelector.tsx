'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Check, ChevronDown, KeyRound, Search, X } from '@/components/brand/Icons';
import { accountStorage } from '@/lib/account/browser';
import { useChat } from '@/lib/hooks/useChat';
import type { MinimalProvider } from '@/lib/models/types';
import type {
  CatalogPage,
  Offer,
  ProviderConnection,
} from '@/lib/models/catalog/types';

const usd = (n: number) =>
  '$' +
  Number(n.toPrecision(4)).toLocaleString('en-US', {
    maximumFractionDigits: 5,
  });
export default function ModelSelector() {
  const { chatModelProvider: selected, setChatModelProvider } = useChat();
  const dialog = useRef<HTMLDialogElement>(null);
  const hubCursors = useRef(new Map<number, string>());
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState(''),
    [price, setPrice] = useState(''),
    [show, setShow] = useState('ready');
  const [page, setPage] = useState<CatalogPage | null>(null),
    [offset, setOffset] = useState(0),
    [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false),
    [problem, setProblem] = useState(''),
    [providers, setProviders] = useState<MinimalProvider[]>([]);
  const [connection, setConnection] = useState<Offer | null>(null),
    [origin, setOrigin] = useState(''),
    [key, setKey] = useState(''),
    [saving, setSaving] = useState(false);
  const [custom, setCustom] = useState(false),
    [customId, setCustomId] = useState(''),
    [service, setService] = useState('openrouter'),
    [available, setAvailable] = useState<ProviderConnection[]>([]);
  const customProvider = available.find((p) => p.id === service);
  useEffect(() => {
    if (!open || !custom) return;
    const controller = new AbortController();
    fetch('/api/model-catalog?connections=1', { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const data = await r.json();
        setAvailable(data.providers);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setProblem('Could not load providers. Try again.');
      });
    return () => controller.abort();
  }, [open, custom, refresh]);
  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    const c = new AbortController();
    fetch('/api/providers', { signal: c.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => v && setProviders(v.providers))
      .catch(() => {});
    return () => c.abort();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const c = new AbortController();
    setBusy(true);
    setProblem('');
    const t = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          q: query,
          price,
          show,
          offset: String(offset),
        });
        if (show === 'hub' && offset)
          params.set('cursor', hubCursors.current.get(offset) || '');
        const r = await fetch('/api/model-catalog?' + params, {
          signal: c.signal,
        });
        if (!r.ok) throw new Error('Could not load the live catalogs.');
        setPage(await r.json());
      } catch (e) {
        if (!c.signal.aborted) {
          setPage(null);
          setProblem('Could not load the live catalogs.');
        }
      } finally {
        if (!c.signal.aborted) setBusy(false);
      }
    }, 120);
    return () => {
      clearTimeout(t);
      c.abort();
    };
  }, [query, price, show, offset, refresh, open]);
  useEffect(() => {
    if (!connection) return;
    const c = new AbortController();
    setOrigin('');
    setKey('');
    fetch(
      '/api/model-catalog?provider=' + encodeURIComponent(connection.provider),
      { signal: c.signal },
    )
      .then((r) => r.json())
      .then((v) => {
        if (!c.signal.aborted) setOrigin(v.origin || '');
      })
      .catch(() => {});
    return () => c.abort();
  }, [connection]);
  function select(id: string, model: string, name: string) {
    setChatModelProvider({ providerId: id, key: model });
    accountStorage.setItem('chatModelKey', model);
    accountStorage.setItem('chatModelProviderId', id);
    accountStorage.setItem('chatModelName', name);
    dialog.current?.close();
  }
  async function connect(remove = false) {
    if (!connection) return;
    setSaving(true);
    setProblem('');
    try {
      const r = await fetch('/api/model-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: connection.provider,
          key: remove ? null : key,
          origin,
        }),
      });
      if (!r.ok) throw new Error((await r.json()).message);
      setConnection(null);
      setKey('');
      setRefresh((n) => n + 1);
      if (!remove)
        select(
          (custom ? 'custom:' : 'catalog:') + connection.provider,
          connection.key,
          connection.name,
        );
      else if (selected.providerId === 'catalog:' + connection.provider)
        select('everestq', 'free-auto', 'Qknows Free');
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Connection failed.');
    } finally {
      setSaving(false);
    }
  }
  const label =
    (typeof window !== 'undefined' &&
      accountStorage.getItem('chatModelKey') === selected.key &&
      accountStorage.getItem('chatModelName')) ||
    (selected.key === 'free-auto' ? 'Qknows Free' : selected.key) ||
    'Qknows';
  const own = providers
    .flatMap((p) =>
      p.chatModels.map((m) => ({ ...m, service: p.name, id: p.id })),
    )
    .filter((m) =>
      (m.name + ' ' + m.service).toLowerCase().includes(query.toLowerCase()),
    );
  return (
    <>
      <button
        type="button"
        className="q-model-trigger"
        aria-label={'Choose model, ' + label}
        title={label}
        onClick={() => {
          setCustom(false);
          setCustomId('');
          setOpen(true);
          setConnection(null);
          setOffset(0);
        }}
      >
        <span>{label}</span>
        <ChevronDown size={14} />
      </button>
      {open &&
        createPortal(
          <dialog
            ref={dialog}
            className="q-model-dialog"
            aria-labelledby="q-model-heading"
            onClose={() => {
              setOpen(false);
              setKey('');
              setConnection(null);
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) dialog.current?.close();
            }}
          >
            <div className="q-model-sheet">
              <header>
                <h2 id="q-model-heading">
                  {connection
                    ? 'Connect ' + connection.service
                    : custom
                      ? 'Use a model ID'
                      : 'Models'}
                </h2>
                <button
                  type="button"
                  aria-label="Close models"
                  onClick={() => dialog.current?.close()}
                >
                  <X size={20} />
                </button>
              </header>
              {connection ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    connect();
                  }}
                  className="q-key-form"
                >
                  <p>
                    Your key will be sent to{' '}
                    <strong>{origin || connection.service}</strong> when you use
                    this provider. Its pricing and access limits apply.
                  </p>
                  <label>
                    Provider API key
                    <input
                      type="password"
                      autoComplete="off"
                      value={key}
                      onChange={(e) => setKey(e.target.value)}
                      required
                      minLength={8}
                    />
                  </label>
                  <div className="q-model-buttons">
                    <button type="button" onClick={() => setConnection(null)}>
                      Back
                    </button>
                    {connection.access === 'ready' && (
                      <button
                        type="button"
                        onClick={() => connect(true)}
                        disabled={saving}
                      >
                        Remove key
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={saving || !origin || key.trim().length < 8}
                    >
                      Save and use model
                    </button>
                  </div>
                </form>
              ) : custom ? (
                <form
                  className="q-key-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!customProvider || !customId.trim()) return;
                    if (customProvider.connected)
                      select(
                        'custom:' + service,
                        customId.trim(),
                        customId.trim(),
                      );
                    else
                      setConnection({
                        provider: service,
                        service: customProvider.name,
                        key: customId.trim(),
                        name: customId.trim(),
                        price: 'Variable',
                        kind: 'chat',
                        access: 'connect',
                      });
                  }}
                >
                  <p>
                    Use the exact ID from your provider for a new, private, or
                    fine-tuned chat model. Your own provider key must have
                    access.
                  </p>
                  <label>
                    Provider
                    <select
                      aria-label="Provider for custom model"
                      value={service}
                      onChange={(e) => setService(e.target.value)}
                    >
                      {available.map((p) => (
                        <option value={p.id} key={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Model ID
                    <input
                      autoComplete="off"
                      required
                      maxLength={200}
                      value={customId}
                      onChange={(e) => setCustomId(e.target.value)}
                      placeholder="Enter the provider’s model ID"
                    />
                  </label>
                  <div className="q-model-buttons">
                    <button type="button" onClick={() => setCustom(false)}>
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={!customProvider || !customId.trim()}
                    >
                      {customProvider?.connected
                        ? 'Use this model'
                        : 'Connect provider key'}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <label className="q-model-search">
                    <Search size={17} />
                    <input
                      autoFocus
                      type="search"
                      placeholder="Search models or providers"
                      aria-label="Search models or providers"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setOffset(0);
                      }}
                    />
                  </label>
                  <div className="q-model-filters">
                    <select
                      aria-label="Model access"
                      value={show}
                      onChange={(e) => {
                        setShow(e.target.value);
                        setOffset(0);
                      }}
                    >
                      <option value="ready">Ready to chat</option>
                      <option value="chat">Chat providers</option>
                      <option value="all">
                        Provider directory · all types
                      </option>
                      <option value="hub">Hugging Face Hub</option>
                    </select>
                    <select
                      hidden={show === 'hub'}
                      aria-label="Pricing"
                      value={price}
                      onChange={(e) => {
                        setPrice(e.target.value);
                        setOffset(0);
                      }}
                    >
                      <option value="">All prices</option>
                      <option>Free</option>
                      <option>Paid</option>
                      <option>Variable</option>
                    </select>
                    <button
                      hidden={price === 'Free' || show === 'hub'}
                      className="q-custom-button"
                      type="button"
                      onClick={() => {
                        setCustom(true);
                        setProblem('');
                      }}
                    >
                      Use a model ID
                    </button>
                  </div>
                  <div className="q-model-list" aria-busy={busy}>
                    {show !== 'hub' &&
                      offset === 0 &&
                      own
                        .filter(
                          (m) =>
                            !price ||
                            (price === 'Free' && m.key === 'free-auto'),
                        )
                        .map((m) => (
                          <button
                            type="button"
                            className="q-model-row"
                            key={m.id + '/' + m.key}
                            onClick={() => select(m.id, m.key, m.name)}
                          >
                            <span>
                              <strong>{m.name}</strong>
                              <small>
                                {m.key === 'free-auto'
                                  ? 'Free · No API key · Uses Nemotron or Flint. Providers may retain prompts and answers.'
                                  : m.service}
                              </small>
                            </span>
                            {selected.providerId === m.id &&
                            selected.key === m.key ? (
                              <Check size={16} />
                            ) : (
                              <small>Use</small>
                            )}
                          </button>
                        ))}
                    {busy ? (
                      <p role="status">Loading models…</p>
                    ) : (
                      page?.items.map((m) => (
                        <div className="q-offer" key={m.provider + '/' + m.key}>
                          {m.access === 'external' ? (
                            <a
                              className="q-model-row"
                              href={m.site}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <span>
                                <strong>{m.name}</strong>
                                <small>
                                  {m.service} · {m.kind}
                                  {show === 'hub'
                                    ? ''
                                    : ' · Provider pricing: ' + m.price}
                                  {m.notice && ' · ' + m.notice}
                                </small>
                              </span>
                              <small>
                                {show === 'hub'
                                  ? 'Model card'
                                  : 'Provider site'} <ArrowUpRight size={12} />
                              </small>
                            </a>
                          ) : (
                            <button
                              type="button"
                              className="q-model-row"
                              onClick={() =>
                                m.access === 'ready'
                                  ? select(
                                      'catalog:' + m.provider,
                                      m.key,
                                      m.name,
                                    )
                                  : setConnection(m)
                              }
                            >
                              <span>
                                <strong>{m.name}</strong>
                                <small>
                                  {m.service} ·{' '}
                                  {m.price === 'Free'
                                    ? 'Free · No API key'
                                    : m.price}
                                  {m.notice && ' · ' + m.notice}
                                  {m.input != null &&
                                  m.output != null &&
                                  m.price === 'Paid'
                                    ? ' · ' +
                                      usd(m.input) +
                                      ' in / ' +
                                      usd(m.output) +
                                      ' out per 1M tokens'
                                    : ''}
                                </small>
                              </span>
                              {selected.providerId ===
                                'catalog:' + m.provider &&
                              selected.key === m.key ? (
                                <Check size={16} />
                              ) : (
                                <small>
                                  {m.access === 'ready' ? 'Use' : 'Connect key'}
                                </small>
                              )}
                            </button>
                          )}
                          {m.access === 'ready' &&
                            m.price !== 'Free' &&
                            m.provider !== 'gateway' && (
                              <button
                                type="button"
                                aria-label={'Manage ' + m.service + ' key'}
                                onClick={() => setConnection(m)}
                              >
                                <KeyRound size={15} />
                              </button>
                            )}
                        </div>
                      ))
                    )}
                    {!busy &&
                      page?.total === 0 &&
                      (!own.some(
                        (m) =>
                          !price || (price === 'Free' && m.key === 'free-auto'),
                      ) ||
                        offset > 0) && <p>No models match these filters.</p>}
                  </div>
                  {page && (
                    <footer>
                      <span>
                        {page.total == null
                          ? page.items.length
                            ? offset +
                              1 +
                              '–' +
                              (offset + page.items.length) +
                              ' model cards'
                            : '0 model cards'
                          : page.total.toLocaleString() + ' provider listings'}
                      </span>
                      <div>
                        <button
                          type="button"
                          disabled={offset === 0 || busy}
                          onClick={() => setOffset((n) => Math.max(0, n - 60))}
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          disabled={
                            (show === 'hub'
                              ? !page.nextCursor
                              : offset + 60 >= (page.total || 0)) || busy
                          }
                          onClick={() => {
                            if (page.nextCursor)
                              hubCursors.current.set(
                                offset + 60,
                                page.nextCursor,
                              );
                            setOffset((n) => n + 60);
                          }}
                        >
                          Next
                        </button>
                      </div>
                    </footer>
                  )}
                  {!!page?.offline.length && (
                    <p className="q-model-status">
                      Catalog refresh unavailable for {page.offline.join(', ')}.
                    </p>
                  )}
                </>
              )}
              {problem && (
                <p role="alert" className="q-model-status">
                  {problem}{' '}
                  <button
                    type="button"
                    onClick={() => setRefresh((n) => n + 1)}
                  >
                    Retry
                  </button>
                </p>
              )}
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}

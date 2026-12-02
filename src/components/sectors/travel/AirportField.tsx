'use client';
import { useEffect, useId, useState } from 'react';
export default function AirportField({
  name,
  value,
  change,
  required = true,
}: {
  name: string;
  value: string;
  required?: boolean;
  change?: (v: string) => void;
}) {
  const id = useId(),
    [term, setTerm] = useState(value),
    [focused, focus] = useState(false),
    [items, setItems] = useState<{ code: string; label: string }[]>([]);
  const q = change ? value : term;
  useEffect(() => {
    setItems([]);
    if (!focused || q.trim().length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const r = await fetch(
          '/api/sectors/travel/airports?q=' + encodeURIComponent(q.trim()),
          { signal: controller.signal },
        );
        if (r.ok) {
          const d = await r.json();
          if (!controller.signal.aborted) setItems(d.items || []);
        }
      } catch {}
    }, 175);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [q, focused]);
  return (
    <>
      <input
        name={name}
        type="text"
        list={id}
        maxLength={64}
        required={required}
        autoComplete="off"
        spellCheck={false}
        placeholder="City or airport code"
        title="Type a city and choose its airport, or enter a three-letter IATA code"
        pattern="[A-Za-z]{3}"
        value={q}
        onFocus={() => focus(true)}
        onBlur={() => focus(false)}
        onChange={(e) =>
          change ? change(e.target.value) : setTerm(e.target.value)
        }
      />
      <datalist id={id}>
        {items.map((p) => (
          <option key={p.code} value={p.code}>
            {p.label}
          </option>
        ))}
      </datalist>
    </>
  );
}

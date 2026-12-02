type Entry<T> = { value: T; time: number };
export function feedCache<T>(ttl: number, maxStale: number, capacity: number) {
  const records = new Map<string, Entry<T>>(),
    pending = new Map<string, Promise<Entry<T>>>();
  return async (key: string, load: () => Promise<T>) => {
    const saved = records.get(key),
      now = Date.now();
    if (saved && now - saved.time < ttl) return { ...saved, stale: false };
    let work = pending.get(key);
    if (!work) {
      work = load()
        .then((value) => {
          const entry = { value, time: Date.now() };
          records.delete(key);
          records.set(key, entry);
          if (records.size > capacity)
            records.delete(records.keys().next().value!);
          return entry;
        })
        .finally(() => pending.delete(key));
      pending.set(key, work);
    }
    try {
      return { ...(await work), stale: false };
    } catch (err) {
      if (saved && Date.now() - saved.time < maxStale)
        return { ...saved, stale: true };
      throw err;
    }
  };
}

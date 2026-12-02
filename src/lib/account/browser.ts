function key(name: string) {
  const account =
    typeof document === 'undefined'
      ? null
      : document.documentElement.dataset.account;
  return account ? 'qknow:' + account + ':' + name : null;
}
export const accountStorage = {
  getItem(name: string) {
    const k = key(name);
    return k ? localStorage.getItem(k) : null;
  },
  setItem(name: string, value: string) {
    const k = key(name);
    if (k) localStorage.setItem(k, value);
  },
  removeItem(name: string) {
    const k = key(name);
    if (k) localStorage.removeItem(k);
  },
};

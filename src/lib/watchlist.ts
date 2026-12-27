export interface SavedStack {
  id: string;
  label: string;
  savedAt: string;
  smartnodeRepo: string;
  smartnodeVersion: string;
  elRepo: string;
  elVersion: string;
  clRepo: string;
  clVersion: string;
}

const STORAGE_KEY = 'rp-upgrade-watch.watchlist.v1';

export function loadWatchlist(): SavedStack[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedStack =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.smartnodeVersion === 'string' &&
        typeof item.elRepo === 'string' &&
        typeof item.clRepo === 'string',
    );
  } catch {
    return [];
  }
}

export function saveWatchlist(items: SavedStack[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {
    // Ignore quota/storage errors in private browsing.
  }
}

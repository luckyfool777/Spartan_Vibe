export const NAVIGATION_EVENT = 'spartan:navigation';

export function navigate(changes: Record<string, string | null>, replace = false) {
  const url = new URL(window.location.href);
  // Accept the original prototype's shared links too.
  url.hash = '';
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href === window.location.href) return;
  window.history[replace ? 'replaceState' : 'pushState']({}, '', url);
  window.dispatchEvent(new Event(NAVIGATION_EVENT));
}

export function params() {
  return new URL(window.location.href).searchParams;
}

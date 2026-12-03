import type { SearchEngine } from '../../../shared/types';
import { assertOpenableUrl } from './openPlan';

/** Always an https search page. Never a private-browsing flag. */
export function buildSearchUrl(query: string, engine: SearchEngine): string {
  const q = encodeURIComponent(query);
  const url = engine === 'google' ? `https://www.google.com/search?q=${q}` : `https://duckduckgo.com/?q=${q}`;
  return assertOpenableUrl(url).toString();
}

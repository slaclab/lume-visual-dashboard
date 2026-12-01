import type { ReactNode } from 'react';

/** Splits a query into lower-case words. Empty words are dropped. */
const terms = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean);

/** True when every word of `query` is somewhere in `text`. Case does not matter. */
export function matchesSearch(text: string, query: string): boolean {
  const lower = text.toLowerCase();
  return terms(query).every((term) => lower.includes(term));
}

/** Wraps each match of the query words in `<mark>`, like the find bar of a browser. */
export function highlightMatches(text: string, query: string): ReactNode {
  const words = terms(query);
  if (words.length === 0) return text;
  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const parts = text.split(new RegExp(`(${escaped.join('|')})`, 'i'));
  return parts.map((part, i) => (i % 2 === 1 ? <mark key={i}>{part}</mark> : part));
}

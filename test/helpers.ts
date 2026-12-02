import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Fetcher } from '../src/api.ts';

const here = dirname(fileURLToPath(import.meta.url));

/** A saved answer from heyresearch.xyz (live, 2 Dec 2026) or a synthetic one built from them (`synthetic-*`). */
export function fixture(name: string): unknown {
  return JSON.parse(readFileSync(join(here, 'fixtures', `${name}.json`), 'utf8')) as unknown;
}

export type Route = { status: number; body: unknown };

/** A fetcher that answers from a table and records what it was asked. */
export function fakeFetcher(routes: Record<string, Route>): { fetcher: Fetcher; calls: { url: string; init: RequestInit }[] } {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher: Fetcher = async (url, init) => {
    calls.push({ url, init });
    const route = routes[url];
    if (!route) return new Response('{"error":"not_found"}', { status: 404 });
    return new Response(JSON.stringify(route.body), { status: route.status, headers: { 'content-type': 'application/json' } });
  };
  return { fetcher, calls };
}

export const NOW = new Date('2026-12-02T21:30:00Z');

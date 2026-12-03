import type { CheckResult } from './api.ts';

/**
 * Ten minutes per token. Kept in memory and, where the browser offers it, in session storage (cleared when the browser
 * closes) so a restarted background worker does not ask HEY again. Errors are never kept: the next look asks again.
 */
export const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 200;
const PREFIX = 'x:';

export type SessionStore = {
  get: (keys: string | string[] | null) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
  remove: (keys: string | string[]) => Promise<void>;
};

type Entry = { at: number; result: CheckResult };

const isEntry = (value: unknown): value is Entry =>
  value !== null && typeof value === 'object' && typeof (value as Entry).at === 'number' && typeof (value as Entry).result === 'object' && (value as Entry).result !== null;

export const cacheable = (result: CheckResult): boolean => result.kind !== 'error';

export class ResultCache {
  private readonly memory = new Map<string, Entry>();
  private readonly session: SessionStore | undefined;
  private readonly clock: () => number;

  constructor(session: SessionStore | undefined, clock: () => number = Date.now) {
    this.session = session;
    this.clock = clock;
  }

  async get(key: string): Promise<CheckResult | null> {
    const now = this.clock();
    let entry = this.memory.get(key);
    if (!entry && this.session) {
      try {
        const stored = (await this.session.get(PREFIX + key))[PREFIX + key];
        if (isEntry(stored)) entry = stored;
      } catch {
        // Session storage is a convenience; the memory map stands without it.
      }
    }
    if (!entry) return null;
    if (now - entry.at >= CACHE_TTL_MS || entry.at > now) {
      this.memory.delete(key);
      void this.session?.remove(PREFIX + key).catch(() => undefined);
      return null;
    }
    this.memory.set(key, entry);
    return entry.result;
  }

  async set(key: string, result: CheckResult): Promise<void> {
    if (!cacheable(result)) return;
    const entry: Entry = { at: this.clock(), result };
    this.memory.delete(key);
    this.memory.set(key, entry);
    while (this.memory.size > MAX_ENTRIES) {
      const oldest = this.memory.keys().next().value;
      if (oldest === undefined) break;
      this.memory.delete(oldest);
      void this.session?.remove(PREFIX + oldest).catch(() => undefined);
    }
    try {
      await this.session?.set({ [PREFIX + key]: entry });
    } catch {
      // As above.
    }
  }

  async delete(key: string): Promise<void> {
    this.memory.delete(key);
    try {
      await this.session?.remove(PREFIX + key);
    } catch {
      // As above.
    }
  }
}

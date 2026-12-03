import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CACHE_TTL_MS, ResultCache } from '../src/cache.ts';
import { DESCRIPTION, manifest } from '../src/manifest.ts';

describe('permissions', () => {
  for (const browser of ['chrome', 'firefox'] as const) {
    it(`${browser}: storage, heyresearch.xyz and the five covered sites, nothing more`, () => {
      const m = manifest(browser, '0.1.0');
      assert.equal(m['manifest_version'], 3);
      assert.deepEqual(m['permissions'], ['storage']);
      assert.deepEqual(m['host_permissions'], ['https://heyresearch.xyz/*']);
      const scripts = m['content_scripts'] as { matches: string[] }[];
      assert.equal(scripts.length, 1);
      assert.deepEqual(scripts[0]?.matches, [
        'https://dexscreener.com/*',
        'https://ponsfamily.com/*',
        'https://www.ponsfamily.com/*',
        'https://robinhoodchain.blockscout.com/*',
        'https://base.blockscout.com/*',
      ]);
      const json = JSON.stringify(m);
      for (const broad of ['<all_urls>', '*://*/*', 'tabs', 'history', 'cookies', 'webRequest', 'scripting', 'activeTab']) assert.ok(!json.includes(broad), `${browser} asks for ${broad}`);
      assert.equal(m['content_security_policy'], undefined);
      assert.equal(m['web_accessible_resources'], undefined);
    });
  }

  it('fits the Chrome Web Store’s 132-character description', () => {
    assert.ok(DESCRIPTION.length <= 132, String(DESCRIPTION.length));
  });

  it('Firefox gets an add-on id and background scripts; Chrome a service worker', () => {
    const firefox = manifest('firefox', '0.1.0') as { browser_specific_settings: { gecko: { id: string } }; background: unknown };
    assert.equal(firefox.browser_specific_settings.gecko.id, 'hey-check@heyresearch.xyz');
    assert.deepEqual(firefox.background, { scripts: ['background.js'] });
    assert.deepEqual(manifest('chrome', '0.1.0')['background'], { service_worker: 'background.js' });
  });
});

describe('the ten-minute cache', () => {
  it('answers for ten minutes, then asks again; never keeps an error', async () => {
    let now = 1_000_000;
    const cache = new ResultCache(undefined, () => now);
    await cache.set('4663:0xabc', { kind: 'quiet' });
    assert.deepEqual(await cache.get('4663:0xabc'), { kind: 'quiet' });
    now += CACHE_TTL_MS - 1;
    assert.deepEqual(await cache.get('4663:0xabc'), { kind: 'quiet' });
    now += 1;
    assert.equal(await cache.get('4663:0xabc'), null);
    await cache.set('4663:0xdef', { kind: 'error', reason: 'busy' });
    assert.equal(await cache.get('4663:0xdef'), null);
  });

  it('survives a restarted worker through session storage', async () => {
    const store = new Map<string, unknown>();
    const session = {
      get: async (key: string | string[] | null) => (typeof key === 'string' && store.has(key) ? { [key]: store.get(key) } : {}),
      set: async (items: Record<string, unknown>) => {
        for (const [k, v] of Object.entries(items)) store.set(k, v);
      },
      remove: async (keys: string | string[]) => {
        for (const k of Array.isArray(keys) ? keys : [keys]) store.delete(k);
      },
    };
    await new ResultCache(session).set('8453:0xabc', { kind: 'quiet' });
    assert.deepEqual(await new ResultCache(session).get('8453:0xabc'), { kind: 'quiet' });
  });
});

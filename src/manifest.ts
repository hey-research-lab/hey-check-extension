/**
 * The two manifests, from one description. The permissions are the whole of what HEY X-Ray asks for:
 * - `storage`: the ten-minute answer cache, in session storage (cleared when the browser closes);
 * - `https://heyresearch.xyz/*`: the one site it asks;
 * - content scripts on the five sites whose token pages it reads. No `<all_urls>`, no tabs, no history, no cookies.
 */

export const CONTENT_MATCHES = [
  'https://dexscreener.com/*',
  'https://ponsfamily.com/*',
  'https://www.ponsfamily.com/*',
  'https://robinhoodchain.blockscout.com/*',
  'https://base.blockscout.com/*',
] as const;

export const HOST_PERMISSIONS = ['https://heyresearch.xyz/*'] as const;

export const PERMISSIONS = ['storage'] as const;

export const NAME = 'HEY X-Ray';

/** At most 132 characters (Chrome Web Store). */
export const DESCRIPTION = 'See who’s building behind any token: HEY Research Lab’s builder record on DEX Screener, Pons and Blockscout token pages.';

export const GECKO_ID = 'hey-xray@heyresearch.xyz';

const ICONS = { '16': 'icons/icon-16.png', '32': 'icons/icon-32.png', '48': 'icons/icon-48.png', '128': 'icons/icon-128.png' };

export function manifest(browser: 'chrome' | 'firefox', version: string): Record<string, unknown> {
  const base: Record<string, unknown> = {
    manifest_version: 3,
    name: NAME,
    short_name: NAME,
    version,
    description: DESCRIPTION,
    homepage_url: 'https://heyresearch.xyz',
    icons: ICONS,
    action: { default_title: `${NAME}: show or hide the card`, default_icon: { '16': ICONS['16'], '32': ICONS['32'] } },
    permissions: [...PERMISSIONS],
    host_permissions: [...HOST_PERMISSIONS],
    content_scripts: [{ matches: [...CONTENT_MATCHES], js: ['content.js'], run_at: 'document_idle' }],
  };
  if (browser === 'chrome') {
    return { ...base, background: { service_worker: 'background.js' }, minimum_chrome_version: '110' };
  }
  return {
    ...base,
    background: { scripts: ['background.js'] },
    browser_specific_settings: {
      gecko: {
        id: GECKO_ID,
        strict_min_version: '128.0',
        // What leaves the browser: the token address of the page being read (website content). Nothing is collected
        // by HEY Research Lab beyond answering that one question.
        data_collection_permissions: { required: ['websiteContent'] },
      },
    },
  };
}

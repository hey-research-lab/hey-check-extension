import { lookUp, type CheckResult } from './api.ts';
import { ResultCache } from './cache.ts';
import { tokenAddress } from './chains.ts';
import { extensionApi } from './ext.ts';
import { isLookupMessage, type LookupReply } from './messages.ts';

/**
 * The background worker: the one place that talks to HEY. A content script sends a chain id and a token address; this
 * answers from the ten-minute cache or asks heyresearch.xyz. Nothing else is stored, logged or sent anywhere.
 */

const api = extensionApi();
const cache = new ResultCache(api.storage?.session);
const inFlight = new Map<string, Promise<CheckResult>>();

async function answer(chainId: 4663 | 8453, address: string, fresh: boolean): Promise<CheckResult> {
  const key = `${chainId}:${address}`;
  if (fresh) await cache.delete(key);
  else {
    const cached = await cache.get(key);
    if (cached) return cached;
  }
  const pending = inFlight.get(key);
  if (pending) return pending;
  const request = lookUp((url, init) => fetch(url, init), chainId, address)
    .then(async (result) => {
      await cache.set(key, result);
      return result;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}

api.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isLookupMessage(message)) return undefined;
  const address = tokenAddress(message.address);
  if (!address) {
    sendResponse({ ok: false } satisfies LookupReply);
    return undefined;
  }
  answer(message.chainId, address, message.fresh === true)
    .then((result) => sendResponse({ ok: true, result } satisfies LookupReply))
    .catch(() => sendResponse({ ok: false } satisfies LookupReply));
  return true;
});

// The toolbar button brings a closed card back on a page HEY Check reads; anywhere else the message finds no listener.
api.action?.onClicked.addListener((tab) => {
  if (typeof tab.id === 'number') void api.tabs?.sendMessage(tab.id, { type: 'hey-check/toggle' }).catch(() => undefined);
});

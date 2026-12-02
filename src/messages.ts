import type { XrayResult } from './api.ts';
import { isChainId, tokenAddress, type ChainId } from './chains.ts';

/** Content script → background: ask HEY about one token. */
export type LookupMessage = { type: 'hey-xray/lookup'; chainId: ChainId; address: string; fresh?: boolean };

/** Background → content script: the toolbar button was pressed on this tab. */
export type ToggleMessage = { type: 'hey-xray/toggle' };

export type LookupReply = { ok: true; result: XrayResult } | { ok: false };

export function isLookupMessage(value: unknown): value is LookupMessage {
  if (value === null || typeof value !== 'object') return false;
  const message = value as Record<string, unknown>;
  return message['type'] === 'hey-xray/lookup' && isChainId(message['chainId']) && typeof message['address'] === 'string' && tokenAddress(message['address']) !== null;
}

export function isToggleMessage(value: unknown): value is ToggleMessage {
  return value !== null && typeof value === 'object' && (value as Record<string, unknown>)['type'] === 'hey-xray/toggle';
}

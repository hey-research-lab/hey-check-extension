/**
 * The chains HEY Check asks HEY about. Robinhood Chain (4663) is HEY's home and the default; Base (8453) is opt-in on
 * HEY's machine surfaces since 30 Nov 2026 and is asked for only from a Base page.
 */
export const ROBINHOOD_CHAIN_ID = 4663 as const;
export const BASE_CHAIN_ID = 8453 as const;

export type ChainId = typeof ROBINHOOD_CHAIN_ID | typeof BASE_CHAIN_ID;

export const CHAIN_NAMES: Readonly<Record<ChainId, string>> = {
  [ROBINHOOD_CHAIN_ID]: 'Robinhood Chain',
  [BASE_CHAIN_ID]: 'Base',
};

export const isChainId = (value: unknown): value is ChainId => value === ROBINHOOD_CHAIN_ID || value === BASE_CHAIN_ID;

export const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
export const DEAD_ADDRESS = '0x000000000000000000000000000000000000dead';

/** A token identity: 0x and 40 hex characters, lower-cased; never the zero or burn address. */
export function tokenAddress(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || !ADDRESS_RE.test(value)) return null;
  const lower = value.toLowerCase();
  if (lower === ZERO_ADDRESS || lower === DEAD_ADDRESS) return null;
  return lower;
}

/** HEY's public site. Every request goes here and nowhere else. */
export const HEY_ORIGIN = 'https://heyresearch.xyz' as const;

/** The name this extension declares on every call (docs/PARTNERS.md, "Integration label"). */
export const INTEGRATION = 'hey-check-extension/1.0' as const;

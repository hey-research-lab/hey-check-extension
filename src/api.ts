import { HEY_ORIGIN, INTEGRATION, isChainId, tokenAddress, type ChainId } from './chains.ts';

/**
 * HEY's two partner reads, checked and narrowed to what the card prints.
 *
 * - `GET /api/v1/scan?chain=&token=` first: a 200 for every well-formed token, with `found: false` and a reason for one
 *   HEY has no page for (one request answers the common case).
 * - `GET /api/v1/builder?chain=&token=` only when the scan found a page whose building HEY reads as this token's: the
 *   latest counted ship with its date and evidence receipt.
 *
 * Every answer is untrusted: each field is checked for its type, text is bounded and stripped of control characters,
 * and a link is kept only when it points at heyresearch.xyz. Unknown stays unknown: a count HEY did not send is
 * `null`, never 0.
 */

export type ActivityCode = 'SHIPPING' | 'ACTIVE' | 'RESUMED' | 'QUIET' | 'DORMANT' | 'UNKNOWN';
export type TokenCheck = 'VERIFIED' | 'UNVERIFIED' | 'MISMATCH' | null;

export type BuilderFacts = {
  kind: 'builder';
  chainId: ChainId;
  address: string;
  projectName: string;
  /** HEY's activity code, for the chip's colour only; the words are `statusLabel`. */
  status: ActivityCode;
  /** HEY's own words for the status ("Shipping", "Not measured — no builder source linked", "Activity status not scored yet"). */
  statusLabel: string;
  statusHelp: string | null;
  /** True when HEY has not scored this page's status on this chain yet (`not_scored_on_chain`). */
  statusNotScored: boolean;
  showsVerifiedBuilder: boolean;
  tokenCheck: TokenCheck;
  /** HEY's words for the token check ("Project names this contract", "Not named by the project" …). */
  tokenCheckLabel: string | null;
  activityMeasured: boolean;
  /** Counted ships in 30 days; `null` when HEY did not measure building (never 0 for "unknown"). */
  countedShips30d: number | null;
  /** The latest counted ship; `null` when HEY holds none. Read from the builder card only. */
  latestShip: { title: string; at: string; evidenceUrl: string | null } | null;
  /** False when the builder card did not answer, so the latest counted ship is not read (never "none"). */
  latestShipRead: boolean;
  projectUrl: string;
  asOf: string | null;
};

export type NotTheTokensFacts = {
  kind: 'not_the_projects';
  chainId: ChainId;
  address: string;
  tokenCheck: TokenCheck;
  tokenCheckLabel: string | null;
  scanUrl: string | null;
};

export type UnknownFacts = {
  kind: 'unknown';
  chainId: ChainId;
  address: string;
  /** HEY holds this token (a launch record, say) but has published no page for it. */
  indexed: boolean;
  /** HEY's own sentence about published projects carrying this token's name or ticker, when it sent one. */
  namesakeLine: string | null;
  scanUrl: string | null;
};

export type IssuerFacts = { kind: 'issuer'; chainId: ChainId; address: string; sentence: string };

/** The zero address or a chain HEY does not answer: the card says nothing. */
export type QuietFacts = { kind: 'quiet' };

export type ErrorFacts = { kind: 'error'; reason: 'busy' | 'unavailable' | 'invalid_answer' };

export type CheckResult = BuilderFacts | NotTheTokensFacts | UnknownFacts | IssuerFacts | QuietFacts | ErrorFacts;

// ---------------------------------------------------------------------------------------------------------------------
// Checking untrusted text and links

/** Control, invisible and bidirectional-override characters; a lone surrogate. */
const UNSAFE_CHARS = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufeff\uffa0\ufff0-\ufff8]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

/** Text from HEY's answer as one bounded line, or null when it is not text. */
export function cleanText(value: unknown, max = 160): string | null {
  if (typeof value !== 'string') return null;
  const text = value.replace(UNSAFE_CHARS, ' ').replace(/\s+/g, ' ').trim();
  if (text.length === 0) return null;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** A link on heyresearch.xyz, or null. The card never links anywhere else. */
export function heyLink(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 600) return null;
  try {
    const url = new URL(value);
    if (url.origin !== HEY_ORIGIN || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function isoTime(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const at = Date.parse(value);
  return Number.isFinite(at) ? new Date(at).toISOString() : null;
}

function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 1_000_000 ? value : null;
}

const ACTIVITY_CODES: readonly ActivityCode[] = ['SHIPPING', 'ACTIVE', 'RESUMED', 'QUIET', 'DORMANT', 'UNKNOWN'];

function activityCode(value: unknown): ActivityCode {
  const upper = typeof value === 'string' ? value.toUpperCase() : '';
  return (ACTIVITY_CODES as readonly string[]).includes(upper) ? (upper as ActivityCode) : 'UNKNOWN';
}

function tokenCheck(value: unknown): TokenCheck {
  return value === 'VERIFIED' || value === 'UNVERIFIED' || value === 'MISMATCH' ? value : null;
}

type Json = Record<string, unknown>;

/** A JSON object with no prototype-polluting key at any depth. */
export function isPlainAnswer(value: unknown, depth = 0): value is Json {
  if (value === null || typeof value !== 'object' || Array.isArray(value) || depth > 8) return false;
  for (const [key, inner] of Object.entries(value)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return false;
    if (inner !== null && typeof inner === 'object') {
      if (Array.isArray(inner)) {
        for (const item of inner) if (item !== null && typeof item === 'object' && !isPlainAnswer(item, depth + 1)) return false;
      } else if (!isPlainAnswer(inner, depth + 1)) return false;
    }
  }
  return true;
}

const asObject = (value: unknown): Json | null => (value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : null);

/** HEY Scan of a Robinhood Chain address; HEY's scan reads Robinhood Chain only. */
export const heyScanUrl = (chainId: ChainId, address: string): string | null => (chainId === 4663 ? `${HEY_ORIGIN}/scan/${address}` : null);

// ---------------------------------------------------------------------------------------------------------------------
// Reading the two answers

/**
 * What the scan answer says on its own. `needsBuilder` is true when the builder card should be read for the latest
 * counted ship; the scan's facts stand without it.
 */
export function readScan(answer: unknown, chainId: ChainId, address: string): { result: CheckResult; needsBuilder: boolean } {
  const scan = isPlainAnswer(answer) ? answer : null;
  if (!scan || typeof scan['found'] !== 'boolean') return { result: { kind: 'error', reason: 'invalid_answer' }, needsBuilder: false };
  if (scan['chainId'] !== undefined && scan['chainId'] !== chainId && scan['reason'] !== 'chain') {
    return { result: { kind: 'error', reason: 'invalid_answer' }, needsBuilder: false };
  }
  if (typeof scan['contractAddress'] === 'string' && scan['contractAddress'].toLowerCase() !== address && scan['reason'] !== 'not_a_token') {
    return { result: { kind: 'error', reason: 'invalid_answer' }, needsBuilder: false };
  }
  if (scan['found'] === false) {
    const reason = scan['reason'];
    if (reason === 'not_a_token' || reason === 'chain') return { result: { kind: 'quiet' }, needsBuilder: false };
    if (reason === 'issuer_token') {
      const sentence = cleanText(scan['message'], 220);
      return { result: sentence ? { kind: 'issuer', chainId, address, sentence } : { kind: 'quiet' }, needsBuilder: false };
    }
    const namesakes = asObject(scan['publishedNamesakes']);
    return {
      result: {
        kind: 'unknown',
        chainId,
        address,
        indexed: scan['indexed'] === true,
        namesakeLine: namesakes ? cleanText(namesakes['line'], 400) : null,
        scanUrl: heyLink(scan['scan_url']) ?? heyScanUrl(chainId, address),
      },
      needsBuilder: false,
    };
  }

  const check = tokenCheck(scan['token_verification']);
  const checkLabel = cleanText(scan['token_verification_label'], 80);
  // A token the project's own record does not tie to it: never print the project's building as the token's.
  if (scan['activity_applies_to_token'] !== true) {
    return {
      result: { kind: 'not_the_projects', chainId, address, tokenCheck: check, tokenCheckLabel: checkLabel, scanUrl: heyScanUrl(chainId, address) },
      needsBuilder: false,
    };
  }
  const project = asObject(scan['project']);
  const activity = asObject(scan['activity']) ?? {};
  const projectName = cleanText(project?.['name'], 80);
  const projectUrl = heyLink(scan['project_link']) ?? heyLink(scan['project_url']);
  if (!projectName || !projectUrl) return { result: { kind: 'error', reason: 'invalid_answer' }, needsBuilder: false };
  const measured = scan['activity_measured'] === true;
  const notScored = scan['status_withheld'] === 'not_scored_on_chain';
  return {
    result: {
      kind: 'builder',
      chainId,
      address,
      projectName,
      status: notScored ? 'UNKNOWN' : activityCode(scan['status']),
      statusLabel: cleanText(scan['status_label'], 120) ?? 'Not measured',
      statusHelp: cleanText(scan['status_help'], 400),
      statusNotScored: notScored,
      showsVerifiedBuilder: scan['shows_verified_builder'] === true,
      tokenCheck: check,
      tokenCheckLabel: checkLabel,
      activityMeasured: measured,
      countedShips30d: measured ? count(activity['meaningful_ships_30d']) : null,
      // The scan's newest ship is not always a counted one, so the card waits for the builder card's.
      latestShip: null,
      latestShipRead: false,
      projectUrl,
      asOf: isoTime(scan['as_of']),
    },
    needsBuilder: true,
  };
}

/** The scan's builder facts, sharpened by the builder card when it answered for the same token. */
export function mergeBuilder(scanFacts: BuilderFacts, answer: unknown): BuilderFacts {
  const card = isPlainAnswer(answer) ? answer : null;
  if (!card || typeof card['contract_address'] !== 'string' || card['contract_address'].toLowerCase() !== scanFacts.address) return scanFacts;
  if (card['chain_id'] !== scanFacts.chainId) return scanFacts;
  if (card['activity_applies_to_token'] !== true) return scanFacts;
  const ship = asObject(card['latest_meaningful_ship']);
  const shipTitle = ship ? cleanText(ship['title']) : null;
  const shipAt = ship ? isoTime(ship['timestamp']) : null;
  const measured = card['activity_measured'] === true;
  const notScored = card['hey_status_withheld'] === 'not_scored_on_chain';
  return {
    ...scanFacts,
    projectName: cleanText(card['hey_project_name'], 80) ?? scanFacts.projectName,
    status: notScored ? 'UNKNOWN' : activityCode(card['hey_status']),
    statusLabel: cleanText(card['hey_status_label'], 120) ?? scanFacts.statusLabel,
    statusHelp: cleanText(card['hey_status_help'], 400) ?? scanFacts.statusHelp,
    statusNotScored: notScored || scanFacts.statusNotScored,
    showsVerifiedBuilder: card['shows_verified_builder'] === true,
    tokenCheck: tokenCheck(card['token_verification']) ?? scanFacts.tokenCheck,
    tokenCheckLabel: cleanText(card['token_verification_label'], 80) ?? scanFacts.tokenCheckLabel,
    activityMeasured: measured,
    // `null` from HEY means "not measured"; a measured count, 0 included, is HEY's finding.
    countedShips30d: measured ? count(card['meaningful_ships_30d']) : null,
    latestShip: ship && shipTitle && shipAt ? { title: shipTitle, at: shipAt, evidenceUrl: heyLink(ship['evidence_link']) } : null,
    latestShipRead: true,
    projectUrl: heyLink(card['project_link']) ?? scanFacts.projectUrl,
    asOf: isoTime(card['as_of']) ?? scanFacts.asOf,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Asking HEY

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

const TIMEOUT_MS = 8_000;
const MAX_BYTES = 256 * 1024;

export const scanUrlFor = (chainId: ChainId, address: string): string => `${HEY_ORIGIN}/api/v1/scan?chain=${chainId}&token=${address}`;
export const builderUrlFor = (chainId: ChainId, address: string): string => `${HEY_ORIGIN}/api/v1/builder?chain=${chainId}&token=${address}`;

type Answer = { status: number; body: unknown };

async function ask(fetcher: Fetcher, url: string): Promise<Answer> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetcher(url, {
      method: 'GET',
      headers: { accept: 'application/json', 'x-hey-integration': INTEGRATION },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal: controller.signal,
    });
    const text = await response.text();
    if (text.length > MAX_BYTES) return { status: response.status, body: null };
    try {
      return { status: response.status, body: JSON.parse(text) as unknown };
    } catch {
      return { status: response.status, body: null };
    }
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ask HEY about one token: the scan, then the builder card when the scan found the token's project. Only the chain id
 * and the token address leave the browser, with the integration name; no cookie, no referrer, no identifier.
 */
export async function lookUp(fetcher: Fetcher, chainId: ChainId, rawAddress: string): Promise<CheckResult> {
  const address = tokenAddress(rawAddress);
  if (!isChainId(chainId) || !address) return { kind: 'quiet' };
  let scan: Answer;
  try {
    scan = await ask(fetcher, scanUrlFor(chainId, address));
  } catch {
    return { kind: 'error', reason: 'unavailable' };
  }
  if (scan.status === 429) return { kind: 'error', reason: 'busy' };
  // A 400 is HEY refusing the address as no token identity: the card says nothing.
  if (scan.status === 400) return { kind: 'quiet' };
  if (scan.status !== 200) return { kind: 'error', reason: 'unavailable' };
  const { result, needsBuilder } = readScan(scan.body, chainId, address);
  if (!needsBuilder || result.kind !== 'builder') return result;
  try {
    const builder = await ask(fetcher, builderUrlFor(chainId, address));
    return builder.status === 200 ? mergeBuilder(result, builder.body) : result;
  } catch {
    // The scan's facts stand on their own.
    return result;
  }
}

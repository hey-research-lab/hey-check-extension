import type { TokenCheck } from './api.ts';
import { BASE_CHAIN_ID, CHAIN_NAMES, type ChainId } from './chains.ts';

/**
 * Every sentence the card writes itself. HEY's own labels (the status, the token check) are printed as HEY sends them;
 * these are the words around them, and the fallbacks when HEY sent none.
 */

/** HEY's words for a token check (founder ruling R2: a reader meets "verified" only in "Verified Builder"). */
export function tokenCheckWords(check: TokenCheck, label: string | null): string {
  if (label) return label;
  switch (check) {
    case 'VERIFIED':
      return 'Project names this contract';
    case 'MISMATCH':
      return 'Project names another contract';
    case 'UNVERIFIED':
      return 'Not named by the project';
    default:
      return 'Not checked yet';
  }
}

/** HEY's disclaimer under a name that carries "Robinhood" (`ROBINHOOD_NAME_DISCLAIMER`, HEY's UI rule 16). */
export const ROBINHOOD_NAME_DISCLAIMER = 'An independent project. Not affiliated with or endorsed by Robinhood.';

const ROBINHOOD_NAME_WORD = /(?<![\p{L}\p{N}])robinhood/iu;
const ROBINHOOD_NAME_JOINED = /(?<=\p{Ll})Robinhood/u;

/**
 * HEY's predicate (`nameNeedsRobinhoodDisclaimer`): "Robinhood" as a word or at the head of a joined word, never
 * "Robin Hood" or "Robinhook". A Robinhood Stock Token never reaches a project card (HEY answers it as an issuer's
 * token), so the stock-token exception has nothing to read here.
 */
export function nameNeedsRobinhoodDisclaimer(name: string | null | undefined): boolean {
  if (typeof name !== 'string' || name.length === 0) return false;
  const folded = name.normalize('NFKC');
  return ROBINHOOD_NAME_WORD.test(folded) || ROBINHOOD_NAME_JOINED.test(folded);
}

/** "Verified Builder", or "Verified Builder on Base" for Base's own verdict (HEY holds the badge per chain). */
export const verifiedBuilderWords = (chainId: ChainId): string => (chainId === BASE_CHAIN_ID ? `Verified Builder on ${CHAIN_NAMES[chainId]}` : 'Verified Builder');

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** "under an hour ago", "5 hours ago", "3 days ago", "2 months ago"; a time ahead of the clock is "just now". */
export function ago(at: string, now: Date): string {
  const ms = now.getTime() - Date.parse(at);
  if (!Number.isFinite(ms)) return '';
  if (ms < 0) return 'just now';
  if (ms < HOUR) return 'under an hour ago';
  if (ms < DAY) {
    const hours = Math.floor(ms / HOUR);
    return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  }
  const days = Math.floor(ms / DAY);
  if (days < 60) return `${days} day${days === 1 ? '' : 's'} ago`;
  const months = Math.floor(days / 30);
  if (months < 24) return `${months} months ago`;
  return `${Math.floor(days / 365)} years ago`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2 Dec 2026" (UTC). */
export function day(at: string): string {
  const date = new Date(Date.parse(at));
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** "7 counted ships" (in the last 30 days); "Not measured" when HEY did not measure building. Never 0 for unknown. */
export function countedShipsWords(n: number | null): string {
  if (n === null) return 'Not measured';
  return `${n} counted ship${n === 1 ? '' : 's'}`;
}

export const WORDS = {
  product: 'HEY X-Ray',
  regionLabel: 'HEY X-Ray: who is building behind this token',
  loading: 'Reading HEY’s record…',
  openOnHey: 'Open on HEY',
  latestShipHead: 'Latest counted ship',
  countHead: 'Last 30 days',
  latestShipNone: 'HEY has recorded no counted ship for this project.',
  latestShipNotMeasured: 'Not measured',
  latestShipNotRead: 'Not read just now',
  evidence: 'Evidence',
  tokenCheckHead: 'Token check',
  unknownTitle: 'HEY has no page for this token',
  unknownBody: 'That is a statement about HEY’s index, not about the token.',
  unknownIndexed: 'HEY holds this token’s record but has not published a project page for it.',
  scanCta: 'Check it on HEY Scan',
  notTheProjectsTitle: 'Not tied to a project on HEY',
  notTheProjectsBody: 'HEY does not read any project’s building as this token’s.',
  issuerTitle: 'Not a project on HEY',
  busy: 'HEY is busy right now. Try again in a minute.',
  unavailable: 'HEY did not answer just now.',
  invalidAnswer: 'HEY’s answer could not be read.',
  retry: 'Try again',
  minimise: 'Minimise',
  expand: 'Show HEY X-Ray',
  close: 'Close',
  footer: 'HEY reports what a team shipped. It says nothing about what a token will do.',
  asOf: 'Record as of',
} as const;

/**
 * Words the card never writes in its own voice (HEY's product rules: no verdict, no signal, no promise, no wallet
 * labels). Held by the tests against every sentence the card can draw.
 */
export const FORBIDDEN_WORDS: readonly RegExp[] = [
  /\bsafe\b/i,
  /\bunsafe\b/i,
  /\brug(s|ged|pull)?\b/i,
  /\bscam/i,
  /\baudited\b/i,
  /\balpha\b/i,
  /\bbullish\b/i,
  /\bbearish\b/i,
  /\bbuy\b/i,
  /\bsell\b/i,
  /\b100x\b/i,
  /\bundervalued\b/i,
  /\bguarantee/i,
  /\bsmart money\b/i,
  /\bwhale/i,
  /\bdev wallet\b/i,
  /\brisk/i,
  /\b(score|rating)\s*[:=]?\s*\d/i,
  /\/\s*100\b/,
  /\bgrade\b/i,
  /\babandoned\b/i,
  /\bdead\b/i,
  /\bofficial robinhood\b/i,
  /\bhood chain\b/i,
  /\btokenized stocks?\b/i,
];

/** "verified" appears only inside "Verified Builder" (R2). */
export function verifiedOutsideBadge(text: string): boolean {
  return /verified/i.test(text.replace(/Verified Builder/g, ''));
}

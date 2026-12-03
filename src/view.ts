import type { ActivityCode, CheckResult } from './api.ts';
import { ROBINHOOD_NAME_DISCLAIMER, WORDS, ago, countedShipsWords, day, nameNeedsRobinhoodDisclaimer, tokenCheckWords, verifiedBuilderWords } from './words.ts';

/**
 * The card as data: every word it shows and every link, decided here from HEY's answer and nowhere else. The DOM code
 * only draws this, so the tests read exactly what a reader would.
 *
 * Order (HEY's UI rule 15, answer first): the project and its status, the latest counted ship, the count, the token
 * check, then the way to HEY. No price, valuation, holders, score or verdict is ever part of it.
 */

export type Tone = 'shipping' | 'active' | 'resumed' | 'quiet' | 'dormant' | 'unknown' | 'neutral' | 'error';

export type Link = { label: string; url: string };

export type Row = { head: string; text: string; detail?: string; link?: Link };

export type CardView = {
  state: 'loading' | 'builder' | 'not_the_projects' | 'unknown' | 'issuer' | 'error';
  title: string;
  badge?: string;
  disclaimer?: string;
  status?: { tone: Tone; head: string; reason?: string; help?: string };
  paragraphs: string[];
  rows: Row[];
  cta?: Link;
  retry?: boolean;
  footer?: string;
  /** The short line a minimised card shows. */
  summary: string;
};

const NOT_MEASURED_PREFIX = 'Not measured — ';

const TONES: Readonly<Record<ActivityCode, Tone>> = {
  SHIPPING: 'shipping',
  ACTIVE: 'active',
  RESUMED: 'resumed',
  QUIET: 'quiet',
  DORMANT: 'dormant',
  UNKNOWN: 'unknown',
};

/** "Not measured — no builder source linked" as a chip's head and its reason (HEY's `activityChipWords`). */
export function chipWords(label: string): { head: string; reason?: string } {
  if (!label.startsWith(NOT_MEASURED_PREFIX)) return { head: label };
  const reason = label.slice(NOT_MEASURED_PREFIX.length);
  return { head: 'Not measured', reason: `${reason.charAt(0).toUpperCase()}${reason.slice(1)}` };
}

export const loadingView = (): CardView => ({ state: 'loading', title: WORDS.product, paragraphs: [WORDS.loading], rows: [], summary: WORDS.loading });

/** The card for an answer, or null when the card should say nothing (the zero address, a chain HEY does not answer). */
export function cardView(result: CheckResult, now: Date): CardView | null {
  switch (result.kind) {
    case 'quiet':
      return null;
    case 'error': {
      const text = result.reason === 'busy' ? WORDS.busy : result.reason === 'invalid_answer' ? WORDS.invalidAnswer : WORDS.unavailable;
      return { state: 'error', title: WORDS.product, paragraphs: [text], rows: [], retry: true, summary: text };
    }
    case 'issuer':
      return { state: 'issuer', title: WORDS.issuerTitle, paragraphs: [result.sentence], rows: [], summary: WORDS.issuerTitle };
    case 'unknown': {
      const paragraphs: string[] = [WORDS.unknownBody];
      if (result.indexed) paragraphs.push(WORDS.unknownIndexed);
      if (result.namesakeLine) paragraphs.push(result.namesakeLine);
      return {
        state: 'unknown',
        title: WORDS.unknownTitle,
        paragraphs,
        rows: [],
        ...(result.scanUrl ? { cta: { label: WORDS.scanCta, url: result.scanUrl } } : {}),
        summary: WORDS.unknownTitle,
      };
    }
    case 'not_the_projects':
      return {
        state: 'not_the_projects',
        title: WORDS.notTheProjectsTitle,
        paragraphs: [WORDS.notTheProjectsBody],
        rows: [{ head: WORDS.tokenCheckHead, text: tokenCheckWords(result.tokenCheck, result.tokenCheckLabel) }],
        ...(result.scanUrl ? { cta: { label: WORDS.scanCta, url: result.scanUrl } } : {}),
        summary: WORDS.notTheProjectsTitle,
      };
    case 'builder': {
      const chip = chipWords(result.statusLabel);
      const tone: Tone = result.statusNotScored ? 'unknown' : TONES[result.status];
      const rows: Row[] = [];

      if (!result.latestShipRead) {
        rows.push({ head: WORDS.latestShipHead, text: WORDS.latestShipNotRead });
      } else if (result.latestShip) {
        const ship = result.latestShip;
        rows.push({
          head: WORDS.latestShipHead,
          text: ship.title,
          detail: `${ago(ship.at, now)} · ${day(ship.at)}`,
          ...(ship.evidenceUrl ? { link: { label: WORDS.evidence, url: ship.evidenceUrl } } : {}),
        });
      } else {
        rows.push({ head: WORDS.latestShipHead, text: result.activityMeasured ? WORDS.latestShipNone : WORDS.latestShipNotMeasured });
      }
      rows.push({ head: WORDS.countHead, text: countedShipsWords(result.activityMeasured ? result.countedShips30d : null) });
      rows.push({ head: WORDS.tokenCheckHead, text: tokenCheckWords(result.tokenCheck, result.tokenCheckLabel) });

      const shipped = result.latestShip ? `last counted ship ${ago(result.latestShip.at, now)}` : '';
      return {
        state: 'builder',
        title: result.projectName,
        ...(result.showsVerifiedBuilder ? { badge: verifiedBuilderWords(result.chainId) } : {}),
        ...(nameNeedsRobinhoodDisclaimer(result.projectName) ? { disclaimer: ROBINHOOD_NAME_DISCLAIMER } : {}),
        status: { tone, head: chip.head, ...(chip.reason ? { reason: chip.reason } : {}), ...(result.statusHelp ? { help: result.statusHelp } : {}) },
        paragraphs: [],
        rows,
        cta: { label: WORDS.openOnHey, url: result.projectUrl },
        footer: result.asOf ? `${WORDS.footer} ${WORDS.asOf} ${day(result.asOf)}.` : WORDS.footer,
        summary: [result.statusNotScored ? result.statusLabel : chip.head, shipped].filter(Boolean).join(' · '),
      };
    }
  }
}

/** Every sentence a view shows, for the tests' word checks. */
export function viewText(view: CardView): string {
  return [
    view.title,
    view.badge,
    view.disclaimer,
    view.status?.head,
    view.status?.reason,
    view.status?.help,
    ...view.paragraphs,
    ...view.rows.flatMap((row) => [row.head, row.text, row.detail, row.link?.label]),
    view.cta?.label,
    view.footer,
    view.summary,
  ]
    .filter((part): part is string => typeof part === 'string')
    .join('\n');
}

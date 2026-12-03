import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mergeBuilder, readScan, type BuilderFacts, type CheckResult } from '../src/api.ts';
import type { ChainId } from '../src/chains.ts';
import { cardView, chipWords, loadingView, viewText, type CardView } from '../src/view.ts';
import { FORBIDDEN_WORDS, ROBINHOOD_NAME_DISCLAIMER, WORDS, ago, countedShipsWords, nameNeedsRobinhoodDisclaimer, verifiedOutsideBadge } from '../src/words.ts';
import { NOW, fixture } from './helpers.ts';

/** The result a reader would get for a saved scan (and builder) answer. */
function resultFor(name: string, chainId: ChainId = 4663): CheckResult {
  const scan = fixture(`scan-${chainId}-${name}`) as Record<string, unknown>;
  const address = String(scan['contractAddress']);
  const { result } = readScan(scan, chainId, address);
  if (result.kind !== 'builder') return result;
  try {
    return mergeBuilder(result, fixture(`builder-${chainId}-${name}`));
  } catch {
    return result;
  }
}

function synthetic(scanName: string, builderName: string | null, chainId: ChainId, address: string): CheckResult {
  const { result } = readScan(fixture(scanName), chainId, address);
  return builderName && result.kind === 'builder' ? mergeBuilder(result as BuilderFacts, fixture(builderName)) : result;
}

const ALL: [string, CheckResult][] = [
  ...['gloam', 'wafermap', 'cyberia', 'darkroute', 'robinhood-dog', 'runecurve', 'verified', 'unknown', 'zero'].map((name): [string, CheckResult] => [name, resultFor(name)]),
  ['base-usdc', resultFor('usdc', 8453)],
  ['base-unknown', resultFor('unknown', 8453)],
  ['base-not-scored', synthetic('synthetic-scan-8453-not-scored', 'synthetic-builder-8453-not-scored', 8453, '0x4200000000000000000000000000000000000abc')],
  ['mismatch', synthetic('synthetic-scan-4663-mismatch', null, 4663, '0x2222222222222222222222222222222222222222')],
  ['namesake', synthetic('synthetic-scan-4663-namesake', null, 4663, '0x3333333333333333333333333333333333333333')],
  ['busy', { kind: 'error', reason: 'busy' }],
  ['unavailable', { kind: 'error', reason: 'unavailable' }],
];

const view = (result: CheckResult): CardView => {
  const card = cardView(result, NOW);
  assert.ok(card, 'expected a card');
  return card;
};

describe('the card never gives a verdict', () => {
  for (const [name, result] of ALL) {
    it(`${name}: no verdict, signal or price word, and "verified" only in "Verified Builder"`, () => {
      const card = cardView(result, NOW);
      if (!card) return;
      const text = viewText(card);
      for (const word of FORBIDDEN_WORDS) assert.doesNotMatch(text, word, `${name} says ${word}`);
      assert.equal(verifiedOutsideBadge(text), false, `${name}: ${text}`);
      // No price, valuation, liquidity, volume or holder figure ever reaches the card.
      assert.doesNotMatch(text, /\$\s?\d|valuation|market cap|liquidity|volume|holders?\b|price/i);
    });
  }

  it('the card’s own words are clean too', () => {
    const own = [...Object.values(WORDS), ROBINHOOD_NAME_DISCLAIMER].join('\n');
    for (const word of FORBIDDEN_WORDS) assert.doesNotMatch(own, word);
    assert.equal(verifiedOutsideBadge(own), false);
  });
});

describe('unknown is not zero', () => {
  it('prints "not measured" for a count HEY did not measure, never 0', () => {
    assert.equal(countedShipsWords(null), 'Not measured');
    for (const name of ['runecurve', 'base-not-scored']) {
      const card = view(ALL.find(([n]) => n === name)![1]);
      assert.deepEqual(card.rows[1], { head: 'Last 30 days', text: 'Not measured' }, name);
      assert.doesNotMatch(viewText(card), /\b0 counted ships?\b/, name);
    }
  });

  it('prints a measured zero as HEY’s finding', () => {
    const text = viewText(view(resultFor('darkroute')));
    // Darkroute's token is not read as its project's, so no count is printed at all for it.
    assert.doesNotMatch(text, /counted ship/);
    const dormant = { ...(resultFor('gloam') as BuilderFacts), countedShips30d: 0, status: 'DORMANT' as const, statusLabel: 'Dormant' };
    assert.equal(view(dormant).rows[1]?.text, '0 counted ships');
  });

  it('a builder fact HEY did not send is "not measured", even if the count field says 0', () => {
    const facts = { ...(resultFor('gloam') as BuilderFacts), activityMeasured: false, countedShips30d: 0 };
    assert.equal(view(facts).rows[1]?.text, 'Not measured');
  });

  it('a latest ship the builder card did not answer for reads "not read", never "none"', () => {
    const facts = { ...(resultFor('gloam') as BuilderFacts), latestShip: null, latestShipRead: false };
    const card = view(facts);
    assert.equal(card.rows[0]?.text, WORDS.latestShipNotRead);
  });
});

describe('what the card shows', () => {
  it('a Verified Builder: status, latest counted ship with its age and evidence, the count, the token check, Open on HEY', () => {
    const card = view(resultFor('gloam'));
    assert.equal(card.title, 'Gloam');
    assert.equal(card.badge, 'Verified Builder');
    assert.equal(card.status?.head, 'Shipping');
    assert.equal(card.status?.tone, 'shipping');
    assert.equal(card.rows[0]?.head, 'Latest counted ship');
    assert.match(card.rows[0]?.detail ?? '', /ago · \d+ \w{3} 2026/);
    assert.equal(card.rows[0]?.link?.label, 'Evidence');
    assert.deepEqual(card.rows[1], { head: 'Last 30 days', text: '5 counted ships' });
    assert.equal(card.rows[2]?.text, 'Project names this contract');
    assert.equal(card.cta?.label, 'Open on HEY');
    assert.match(card.cta?.url ?? '', /^https:\/\/heyresearch\.xyz\//);
  });

  it('splits a "Not measured — reason" label into the chip and its reason', () => {
    const card = view(resultFor('runecurve'));
    assert.equal(card.status?.head, 'Not measured');
    assert.equal(card.status?.reason, 'Builder sources stopped answering');
    assert.equal(chipWords('Not measured — no builder source linked').reason, 'No builder source linked');
    assert.deepEqual(chipWords('Dormant'), { head: 'Dormant' });
  });

  it('a Base page HEY has not scored says so in HEY’s words', () => {
    const card = view(ALL.find(([n]) => n === 'base-not-scored')![1]);
    assert.equal(card.status?.head, 'Activity status not scored yet');
    assert.equal(card.status?.tone, 'unknown');
    assert.match(card.summary, /^Activity status not scored yet/);
  });

  it('a Base Verified Builder is "Verified Builder on Base"', () => {
    const facts = { ...(resultFor('gloam') as BuilderFacts), chainId: 8453 as const };
    assert.equal(view(facts).badge, 'Verified Builder on Base');
  });

  it('a token HEY does not tie to its project: no project name, no activity, the token check, HEY Scan', () => {
    for (const name of ['verified', 'darkroute', 'robinhood-dog', 'mismatch']) {
      const card = view(ALL.find(([n]) => n === name)![1]);
      assert.equal(card.state, 'not_the_projects', name);
      assert.equal(card.title, 'Not tied to a project on HEY');
      assert.equal(card.status, undefined);
      assert.doesNotMatch(viewText(card), /Slop Cash|DarkRoute|Robinhood Dog|WAFERMAP|Shipping|Dormant|Active/);
      assert.equal(card.cta?.label, 'Check it on HEY Scan');
    }
    assert.equal(view(ALL.find(([n]) => n === 'mismatch')![1]).rows[0]?.text, 'Project names another contract');
  });

  it('an unknown token: "HEY has no page for this token" and HEY Scan, about HEY’s index and not the token', () => {
    const card = view(resultFor('unknown'));
    assert.equal(card.title, 'HEY has no page for this token');
    assert.deepEqual(card.paragraphs, ['That is a statement about HEY’s index, not about the token.']);
    assert.equal(card.cta?.url, 'https://heyresearch.xyz/scan/0x1111111111111111111111111111111111111111');
    const namesake = view(ALL.find(([n]) => n === 'namesake')![1]);
    assert.equal(namesake.paragraphs.length, 3);
    assert.match(namesake.paragraphs[2] ?? '', /On chain a token is its contract/);
    // HEY Scan reads Robinhood Chain only: a Base token gets no scan link.
    assert.equal(view(resultFor('unknown', 8453)).cta, undefined);
  });

  it('an issuer’s token is named as the issuer’s', () => {
    const card = view(resultFor('usdc', 8453));
    assert.equal(card.state, 'issuer');
    assert.match(card.paragraphs[0] ?? '', /issued by Circle, not a project on HEY/);
  });

  it('the zero address draws no card', () => {
    assert.equal(cardView(resultFor('zero'), NOW), null);
  });

  it('a failure offers a retry and no link', () => {
    const card = view({ kind: 'error', reason: 'busy' });
    assert.equal(card.retry, true);
    assert.equal(card.cta, undefined);
    assert.equal(loadingView().state, 'loading');
  });
});

describe('the Robinhood name disclaimer', () => {
  it('follows HEY’s predicate', () => {
    for (const name of ['Robinhood Dog', 'RobinhoodSentinel', 'TeamRobinhood', 'robinhood-chain-kit', 'Goji Crypto Robinhood Chain']) assert.equal(nameNeedsRobinhoodDisclaimer(name), true, name);
    for (const name of ['Robin Hood', 'Robinhook', 'xrobinhoodx', 'HoodLock', '']) assert.equal(nameNeedsRobinhoodDisclaimer(name), false, name);
  });

  it('sits under a name that carries "Robinhood"', () => {
    const facts = { ...(resultFor('gloam') as BuilderFacts), projectName: 'Robinhood Dog' };
    assert.equal(view(facts).disclaimer, 'An independent project. Not affiliated with or endorsed by Robinhood.');
    assert.equal(view(resultFor('gloam')).disclaimer, undefined);
  });
});

describe('ages', () => {
  it('reads as people say them', () => {
    assert.equal(ago('2026-12-02T21:00:00Z', NOW), 'under an hour ago');
    assert.equal(ago('2026-12-02T16:00:00Z', NOW), '5 hours ago');
    assert.equal(ago('2026-12-01T20:00:00Z', NOW), '1 day ago');
    assert.equal(ago('2026-09-01T00:00:00Z', NOW), '3 months ago');
    assert.equal(ago('2026-12-03T00:00:00Z', NOW), 'just now');
  });
});

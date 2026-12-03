import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { builderUrlFor, cleanText, heyLink, isPlainAnswer, lookUp, readScan, scanUrlFor } from '../src/api.ts';
import { fakeFetcher, fixture } from './helpers.ts';

const HEY = '0xb33eb16782776b4d738c0fd643577cb0284db610';
const GLOAM = '0xdcd885f5c60b3ad49f6d58718696417314e8724d';
const SLOP = '0xfeb4e36fa4a2a494ff25ae4a63491e4c584a67ae';
const UNKNOWN = '0x1111111111111111111111111111111111111111';
const USDC_BASE = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const BASE_SYNTH = '0x4200000000000000000000000000000000000abc';

describe('asking HEY', () => {
  it('sends only the chain and the token, with the integration name, no cookie and no referrer', async () => {
    const { fetcher, calls } = fakeFetcher({ [scanUrlFor(4663, UNKNOWN)]: { status: 200, body: fixture('scan-4663-unknown') } });
    await lookUp(fetcher, 4663, UNKNOWN.toUpperCase().replace('0X', '0x'));
    assert.equal(calls.length, 1);
    const call = calls[0]!;
    assert.equal(call.url, `https://heyresearch.xyz/api/v1/scan?chain=4663&token=${UNKNOWN}`);
    assert.deepEqual(call.init.headers, { accept: 'application/json', 'x-hey-integration': 'hey-check-extension/1.0' });
    assert.equal(call.init.credentials, 'omit');
    assert.equal(call.init.referrerPolicy, 'no-referrer');
    assert.equal(call.init.redirect, 'error');
  });

  it('refuses a scan answer about another contract', async () => {
    const { fetcher, calls } = fakeFetcher({
      [scanUrlFor(4663, HEY)]: { status: 200, body: fixture('scan-4663-gloam') },
      [builderUrlFor(4663, HEY)]: { status: 200, body: fixture('builder-4663-hey') },
    });
    // The scan fixture is Gloam's: the builder card for another contract is refused, the scan's facts stand.
    const mismatch = await lookUp(fetcher, 4663, HEY);
    assert.equal(mismatch.kind, 'error');
    assert.equal(calls.length, 1);
  });

  it('merges the builder card for the same token', async () => {
    const { fetcher, calls } = fakeFetcher({
      [scanUrlFor(4663, GLOAM)]: { status: 200, body: fixture('scan-4663-gloam') },
      [builderUrlFor(4663, GLOAM)]: { status: 200, body: fixture('builder-4663-gloam') },
    });
    const result = await lookUp(fetcher, 4663, GLOAM);
    assert.equal(calls.length, 2);
    assert.equal(result.kind, 'builder');
    if (result.kind !== 'builder') return;
    assert.equal(result.projectName, 'Gloam');
    assert.equal(result.statusLabel, 'Shipping');
    assert.equal(result.countedShips30d, 5);
    assert.equal(result.latestShipRead, true);
    assert.match(result.latestShip?.evidenceUrl ?? '', /^https:\/\/heyresearch\.xyz\/evidence\/ship:/);
    assert.equal(result.tokenCheckLabel, 'Project names this contract');
    assert.match(result.projectUrl, /^https:\/\/heyresearch\.xyz\/project\/gloam\?utm_source=hey-check-extension/);
  });

  it('keeps the scan’s facts and says the latest ship was not read when the builder card fails', async () => {
    const { fetcher } = fakeFetcher({ [scanUrlFor(4663, GLOAM)]: { status: 200, body: fixture('scan-4663-gloam') } });
    const result = await lookUp(fetcher, 4663, GLOAM);
    assert.equal(result.kind, 'builder');
    if (result.kind !== 'builder') return;
    assert.equal(result.latestShipRead, false);
    assert.equal(result.latestShip, null);
  });

  it('never reads the builder card for a token HEY does not tie to its project', async () => {
    const { fetcher, calls } = fakeFetcher({ [scanUrlFor(4663, SLOP)]: { status: 200, body: fixture('scan-4663-verified') } });
    const result = await lookUp(fetcher, 4663, SLOP);
    assert.equal(calls.length, 1);
    assert.deepEqual(result, {
      kind: 'not_the_projects',
      chainId: 4663,
      address: SLOP,
      tokenCheck: 'UNVERIFIED',
      tokenCheckLabel: 'Not named by the project',
      scanUrl: `https://heyresearch.xyz/scan/${SLOP}`,
    });
  });

  it('answers an unknown token with HEY Scan, and a Base one without (HEY Scan reads Robinhood Chain)', async () => {
    const home = await lookUp(fakeFetcher({ [scanUrlFor(4663, UNKNOWN)]: { status: 200, body: fixture('scan-4663-unknown') } }).fetcher, 4663, UNKNOWN);
    assert.deepEqual(home, { kind: 'unknown', chainId: 4663, address: UNKNOWN, indexed: false, namesakeLine: null, scanUrl: `https://heyresearch.xyz/scan/${UNKNOWN}` });
    const base = await lookUp(fakeFetcher({ [scanUrlFor(8453, UNKNOWN)]: { status: 200, body: fixture('scan-8453-unknown') } }).fetcher, 8453, UNKNOWN);
    assert.equal(base.kind, 'unknown');
    if (base.kind === 'unknown') assert.equal(base.scanUrl, null);
  });

  it('says whose token an issuer’s token is (USDC on Base)', async () => {
    const result = await lookUp(fakeFetcher({ [scanUrlFor(8453, USDC_BASE)]: { status: 200, body: fixture('scan-8453-usdc') } }).fetcher, 8453, USDC_BASE);
    assert.equal(result.kind, 'issuer');
    if (result.kind === 'issuer') assert.equal(result.sentence, 'Circle token: USD Coin (USDC) — issued by Circle, not a project on HEY.');
  });

  it('reads a Base page HEY has not scored as "not scored yet", with no count', async () => {
    const { fetcher } = fakeFetcher({
      [scanUrlFor(8453, BASE_SYNTH)]: { status: 200, body: fixture('synthetic-scan-8453-not-scored') },
      [builderUrlFor(8453, BASE_SYNTH)]: { status: 200, body: fixture('synthetic-builder-8453-not-scored') },
    });
    const result = await lookUp(fetcher, 8453, BASE_SYNTH);
    assert.equal(result.kind, 'builder');
    if (result.kind !== 'builder') return;
    assert.equal(result.statusNotScored, true);
    assert.equal(result.statusLabel, 'Activity status not scored yet');
    assert.equal(result.countedShips30d, null);
  });

  it('says nothing for the zero address or a 400, and offers a retry for 429, 5xx and a network failure', async () => {
    assert.deepEqual(await lookUp(fakeFetcher({}).fetcher, 4663, '0x0000000000000000000000000000000000000000'), { kind: 'quiet' });
    assert.deepEqual(readScan(fixture('scan-4663-zero'), 4663, UNKNOWN).result, { kind: 'quiet' });
    assert.deepEqual(await lookUp(fakeFetcher({ [scanUrlFor(4663, UNKNOWN)]: { status: 400, body: {} } }).fetcher, 4663, UNKNOWN), { kind: 'quiet' });
    assert.deepEqual(await lookUp(fakeFetcher({ [scanUrlFor(4663, UNKNOWN)]: { status: 429, body: {} } }).fetcher, 4663, UNKNOWN), { kind: 'error', reason: 'busy' });
    assert.deepEqual(await lookUp(fakeFetcher({ [scanUrlFor(4663, UNKNOWN)]: { status: 503, body: {} } }).fetcher, 4663, UNKNOWN), { kind: 'error', reason: 'unavailable' });
    const offline = await lookUp(async () => {
      throw new TypeError('Failed to fetch');
    }, 4663, UNKNOWN);
    assert.deepEqual(offline, { kind: 'error', reason: 'unavailable' });
  });
});

describe('untrusted answers', () => {
  it('refuses a prototype-polluting answer', () => {
    assert.equal(isPlainAnswer(JSON.parse('{"found":true,"__proto__":{"x":1}}')), false);
    assert.equal(isPlainAnswer(JSON.parse('{"a":{"constructor":{}}}')), false);
    assert.equal(isPlainAnswer({ found: false }), true);
  });

  it('links only to heyresearch.xyz', () => {
    assert.equal(heyLink('https://heyresearch.xyz/project/x'), 'https://heyresearch.xyz/project/x');
    assert.equal(heyLink('https://heyresearch.xyz.evil.example/project/x'), null);
    assert.equal(heyLink('javascript:alert(1)'), null);
    assert.equal(heyLink('http://heyresearch.xyz/project/x'), null);
    assert.equal(heyLink('https://user@heyresearch.xyz/'), null);
  });

  it('strips control and direction-override characters and bounds text', () => {
    assert.equal(cleanText('Gloam\u202e\u0007 v2\n'), 'Gloam v2');
    assert.equal(cleanText('x'.repeat(500), 20)?.length, 20);
    assert.equal(cleanText(42), null);
  });

  it('never prints another site’s link as the project link', () => {
    const scan = structuredClone(fixture('scan-4663-gloam')) as Record<string, unknown>;
    scan['project_link'] = 'https://phish.example/project/gloam';
    scan['project_url'] = 'https://phish.example/project/gloam';
    assert.equal(readScan(scan, 4663, GLOAM).result.kind, 'error');
  });
});

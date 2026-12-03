# Chrome Web Store listing: HEY Check

Package: `release/hey-check-chrome-0.1.0.zip` (`pnpm package`).

## Store listing

**Name:** HEY Check

**Summary (132 characters at most; the manifest's description):**
See who’s building behind any token.

**Category:** Tools

**Language:** English

**Description:**

HEY Check answers one question on the token page you already have open: is anyone still building this?

Open a token on DEX Screener, Pons or Blockscout, and a small card shows HEY Research Lab’s public record of the
project behind it:

• its activity status in HEY’s words: Shipping, Active, Quiet, Dormant, or Not measured with the reason
• the latest counted ship, how long ago it was, and a link to its evidence
• how many counted ships HEY recorded in the last 30 days
• whether the project’s own site names this contract
• Open on HEY, for the full timeline and every source

When HEY has no page for a token, the card says so (a statement about HEY’s index, not about the token) and links to
HEY Scan. When HEY does not tie a token to a project, the card never lends it that project’s building.

Works on Robinhood Chain and Base pages: dexscreener.com/robinhood and /base, ponsfamily.com launchpad pages, and the
robinhoodchain.blockscout.com and base.blockscout.com explorers.

What it never shows: price, valuation, liquidity, volume, holders, scores or verdicts. Building says nothing about what
a token will do, and this is not investment advice. A figure HEY did not measure reads “Not measured”, never 0.

Private by design: only the token address and chain id are sent, to heyresearch.xyz and nowhere else. No tracking, no
analytics, no account, no cookies. Answers are cached for ten minutes in session storage.

HEY Research Lab is independent and is not affiliated with or endorsed by Robinhood, Base, Coinbase, DEX Screener,
Pons or Blockscout. Open source under the MIT license. The browser companion of the hey-check command-line tool.

**Icon:** `assets/icons/icon-128.png`

**Screenshots (1280x800):** `store/screenshots/1-verified-builder-light.png` … `5-not-tied-light.png`

**Homepage URL:** https://heyresearch.xyz

**Support URL:** https://github.com/hey-research-lab/hey-check-extension/issues (once the repository is public), or
hi@heyresearch.xyz

## Privacy practices tab

**Single purpose:** Show HEY Research Lab’s public builder record for the token on the page the user is viewing.

**Permission justifications:**

- `storage`: caches HEY’s answer for each token for ten minutes in session storage, so the same token is not requested
  twice, and remembers on the device whether the reader minimised the card on a site.
- Host permission `https://heyresearch.xyz/*`: the extension’s only network destination, HEY Research Lab’s public API.
- Content scripts on `dexscreener.com`, `ponsfamily.com`, `robinhoodchain.blockscout.com`, `base.blockscout.com`: read
  the token address of the page being viewed and draw the card on it.

**Remote code:** No, I am not using remote code. All code is in the package.

**Data usage:** Website content (the token contract address shown on the page, sent with the chain id to
heyresearch.xyz to fetch the record). No other category.

Certify all three: not sold to third parties; not used or transferred for purposes unrelated to the single purpose; not
used or transferred to determine creditworthiness or for lending.

**Privacy policy URL:** the public `PRIVACY.md` once the repository is pushed
(https://github.com/hey-research-lab/hey-check-extension/blob/main/PRIVACY.md), or a page on heyresearch.xyz with the same text.

## Distribution

Public, all regions. Free. Publisher declared as a **non-trader** (see the founder's steps).

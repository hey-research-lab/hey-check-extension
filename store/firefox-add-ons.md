# Firefox Add-ons (AMO) listing: HEY Check

Package: `release/hey-check-firefox-0.1.2.xpi` (`pnpm package`). Add-on id `hey-check@heyresearch.xyz`, Firefox 128 or
later. The code is not minified, but esbuild bundles several TypeScript files into each script, so AMO's "Do you need
to submit source code?" is **Yes**: upload `release/hey-check-source-<version>.zip` (`git archive` of the tagged commit);
build with Node 22.18+, `pnpm install && pnpm package`.

## Listing

**Name:** HEY Check

**Summary (250 characters at most):**
See who’s building behind any token. On DEX Screener, Pons and Blockscout token pages, a small card shows HEY Research
Lab’s public record: activity status, the latest counted ship with its evidence, and whether the project names this
contract.

**Categories:** Search Tools; Other

**Tags:** crypto, research, developers, blockchain, open source

**Description:**

HEY Check answers one question on the token page you already have open: is anyone still building this?

On DEX Screener (Robinhood Chain and Base pages), Pons launchpad pages and the Robinhood Chain and Base Blockscout
explorers, a small card shows HEY Research Lab’s public record of the project behind the token:

- its activity status in HEY’s words (Shipping, Active, Quiet, Dormant, or Not measured with the reason)
- the latest counted ship, how long ago it was, and a link to its evidence
- how many counted ships HEY recorded in the last 30 days
- whether the project’s own site names this contract
- Open on HEY, for the full timeline and every source

When HEY has no page for a token, the card says so and links to HEY Scan. When HEY does not tie a token to a project,
the card never lends it that project’s building.

It never shows price, valuation, liquidity, volume, holders, scores or verdicts. Building says nothing about what a
token will do, and this is not investment advice. A figure HEY did not measure reads “Not measured”, never 0.

Only the token address and chain id leave your browser, to heyresearch.xyz. No tracking, analytics, account or
cookies; answers are cached for ten minutes in session storage.

HEY Research Lab is an independent research project, not affiliated with the sites it works on. Open source, MIT. The browser companion of the hey-check command-line tool.

**Homepage:** https://heyresearch.xyz

**Support email:** hi@heyresearch.xyz

**License:** MIT

**Privacy policy:** paste `PRIVACY.md`.

**Data collection (manifest `data_collection_permissions`):** required `websiteContent` (the token address of the page
being viewed is sent to heyresearch.xyz). Nothing optional.

## Notes to the reviewer

HEY Check reads the token address from the page (its URL; on Blockscout its link addresses; on DEX Screener the pair
data the page embeds, its link addresses and the token symbol's address title), sends it with the chain id to https://heyresearch.xyz/api/v1/scan (and /api/v1/builder when a project is
found) from the background script, and draws a card in a shadow root using textContent only. No remote code, no
minification, no web-accessible resources. To build: Node 22.18+, `pnpm install`, `pnpm package`; tests: `pnpm test`.
To try it, open https://robinhoodchain.blockscout.com/token/0xb33eb16782776b4d738c0fd643577cb0284db610.

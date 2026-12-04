# HEY Check

See who's building behind any token.

HEY Check is a browser extension (Chrome and Firefox, Manifest V3) from HEY Research Lab, the browser companion of the
[`hey-check`](https://github.com/hey-research-lab/hey-check) command-line tool. Both ask HEY the same question: is
anyone building it, and what did they ship? When you open a token page on DEX Screener, Pons or Blockscout, the
extension shows one small card with HEY Research Lab's public record of the builders behind that token: whether the
project is still shipping, what it shipped last, and how HEY knows.

**Status:** in review on the Chrome Web Store and Firefox Add-ons. Until it is listed, you can
[try it unpacked](#try-it-unpacked).

![HEY Check on an example token page](store/screenshots/1-verified-builder-light.png)

## Where it works

| Site | Pages | Chain asked |
|---|---|---|
| DEX Screener | `dexscreener.com/robinhood/…` and `dexscreener.com/base/…` (the pair's base token, read from the pair data the page embeds, or two of its own controls agreeing: the symbol's address, the explorer link and DEX Screener's takeover link) | Robinhood Chain (4663) or Base (8453) |
| Pons | `ponsfamily.com/launchpad/<token>` | Robinhood Chain |
| Blockscout | `robinhoodchain.blockscout.com` and `base.blockscout.com`: `/token/<address>`, and `/address/<address>` only when the page links that address's token page | Robinhood Chain or Base |

The card never sits on the page's own controls. Where it would go, it looks for the page's buttons, fields and tabs,
and for fixed or sticky elements and iframes (a cookie banner, a chat bubble, a "verify you are human" check); it tries
the other bottom corner, the bottom left of the page's main column, the bottom centre, then above them; with no free
spot it waits as a small pill you can open at the bottom centre. A spot once
chosen is kept while the page scrolls. Minimising is remembered per site.

Robinhood Chain is the default. On a page it cannot read for sure (a list, a transaction, an account, another chain),
it shows nothing: a card about the wrong contract would be worse than none.

## What the card shows

For a token whose project HEY has published:

- the project's name, and "Verified Builder" (or "Verified Builder on Base") when HEY shows that badge;
- the activity status in HEY's own words: Shipping, Active, Quiet, Dormant, Resumed building, or "Not measured" with
  the reason. A Base page HEY has not scored yet reads "Activity status not scored yet";
- the latest counted ship, how long ago it was, and a link to its evidence receipt on HEY;
- how many counted ships HEY recorded in the last 30 days, or "Not measured";
- the token check: "Project names this contract", "Not named by the project", "Project names another contract" or
  "Not confirmed by the project";
- "Open on HEY", the project's page;
- under a name that carries "Robinhood": "An independent project. Not affiliated with or endorsed by Robinhood."

For anything else:

- a token HEY has no page for: "HEY has no page for this token" (a statement about HEY's index, not the token), and a
  link to HEY Scan on Robinhood Chain;
- a token HEY does not tie to a project (the project's own site does not name it, names another contract, or HEY
  cannot tell it from a lookalike): the card says so and does not lend it any project's building;
- an issuer's token (USDC on Base, a Robinhood Stock Token): HEY's sentence naming the issuer;
- the zero address: nothing.

## What it never shows

No price, valuation, liquidity, volume or holders. No score, grade, rating or verdict, and no word that reads as one.
No buy or sell prompt. Building says nothing about what a token will do. Unknown is never printed as 0: a figure HEY
did not measure reads "Not measured".

HEY Research Lab is independent. It is not Robinhood, Base, Coinbase, DEX Screener, Pons or Blockscout, and none of
them endorses this extension.

## Privacy

Only the token address leaves your browser, with the chain id, to `https://heyresearch.xyz` and nowhere else. No
cookie, no referrer, no identifier, no tracking, no analytics. Answers are kept for ten minutes in the browser's
session storage, which is cleared when the browser closes. The full policy is [PRIVACY.md](PRIVACY.md).

## Permissions

| Permission | Why |
|---|---|
| `storage` | The ten-minute cache of HEY's answers (session storage), and whether you minimised the card on a site (local storage: the site's name and a yes or no). |
| `https://heyresearch.xyz/*` | The one site it asks. |
| Content scripts on `dexscreener.com`, `ponsfamily.com`, `robinhoodchain.blockscout.com`, `base.blockscout.com` | To read which token the page is about and draw the card. |

No `<all_urls>`, tabs, history, cookies or remote code. Everything it runs is in the package.

## How it asks HEY

1. `GET https://heyresearch.xyz/api/v1/scan?chain=<id>&token=<address>` with `x-hey-integration: hey-check-extension/1.0`.
2. Only when the scan found the token's project: `GET /api/v1/builder?chain=<id>&token=<address>` for the latest
   counted ship and its evidence link.

The requests are made by the extension's background worker, never by the page, so the page you are on is not sent as a
referrer. Answers are checked field by field; text is set with `textContent` only, and a link is drawn only when it
points at heyresearch.xyz. The API is documented at <https://heyresearch.xyz/developers>.

## Try it unpacked

```sh
pnpm install
pnpm build          # dist/chrome and dist/firefox
```

- **Chrome:** open `chrome://extensions`, turn on Developer mode, press "Load unpacked" and choose `dist/chrome`.
- **Firefox:** open `about:debugging#/runtime/this-firefox`, press "Load Temporary Add-on…" and choose
  `dist/firefox/manifest.json`.

Then open a Robinhood Chain token on DEX Screener, Pons or Blockscout. The toolbar button shows or hides the card.

## Develop

```sh
pnpm typecheck
pnpm test           # unit tests: page parsing per site, card rules, answers checked, cache, permissions
pnpm package        # release/hey-check-chrome-<version>.zip and release/hey-check-firefox-<version>.xpi
pnpm screenshots    # store/screenshots (1280x800) and test/out (light, dark, narrow, wide), from saved answers
pnpm e2e            # loads dist/chrome into Chromium and checks the card against HEY's live API
```

`test/fixtures/` holds answers saved from heyresearch.xyz on 2 Dec 2026; the `synthetic-*` files are built from them
for states the live data did not hold that day (a Base page not scored yet, a token whose project names another
contract, a token carrying a published project's ticker). Node 22.18 or later runs the TypeScript tests directly.

## Store listings

`store/chrome-web-store.md` and `store/firefox-add-ons.md` hold the listing text and the privacy answers. Both
listings are in review.

## License

MIT. See [LICENSE](LICENSE).

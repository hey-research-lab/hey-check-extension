# HEY Check privacy policy

Last updated: 3 December 2026.

HEY Check is a browser extension published by HEY Research Lab. It shows HEY Research Lab's public record of a token's
builders on DEX Screener, Pons and Blockscout token pages.

## What leaves your browser

When you open a token page on a site HEY Check covers, the extension sends **the token's contract address and the chain
id** (4663 for Robinhood Chain, 8453 for Base) to `https://heyresearch.xyz`, HEY Research Lab's public API, with the
label `x-hey-integration: hey-check-extension/1.0`. Nothing else is sent: no page URL, no referrer, no cookie, no account, no
identifier, no browsing history. On a Blockscout address page, the address is sent only when the page shows it is a
token contract; an account's address is never sent.

The request is made over HTTPS. Like any web server, heyresearch.xyz sees the request's IP address; HEY Research Lab
does not store IP addresses with API requests. HEY counts requests per declared integration name and the published
project an answer was about, never a person (see <https://heyresearch.xyz/privacy>).

## What is stored

HEY's answers are kept for ten minutes in the browser's session storage so the same token is not asked about twice,
and are cleared when the browser closes. If you minimise the card, that choice is remembered for the site (its name,
such as `dexscreener.com`, and whether the card starts minimised) in the browser's local storage on your device.
Nothing else is stored. There is no tracking, analytics, advertising or
remote code, and no data is sold or shared.

## What the extension reads on a page

Only what it needs to tell which token the page is about: the page address, and on DEX Screener and Blockscout the
page's link addresses, the address DEX Screener shows as a token symbol's title, and the pair data DEX Screener
embeds in the page. It reads them in the page and keeps none of them.

## Permissions

- `storage`: the ten-minute cache above.
- Access to `heyresearch.xyz`: the one site it asks.
- Access to `dexscreener.com`, `ponsfamily.com`, `robinhoodchain.blockscout.com` and `base.blockscout.com`: to read
  the token address and draw the card.

## Contact

hi@heyresearch.xyz. The source code is public under the MIT license.

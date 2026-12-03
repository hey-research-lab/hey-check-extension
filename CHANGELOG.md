# Changelog

## 0.1.2

- When both bottom corners hold the page's controls, the card (or its pill) tries the bottom left of the page's main
  content column (the widest column under the middle of the screen, when it does not start at the screen's edge), then
  the bottom centre; with no free spot, the pill waits at the bottom centre. On DEX Screener the pill no longer covers
  the sidebar's sign-in row.

## 0.1.1

- The card no longer covers the page's own buttons, fields and tabs, not only its fixed or sticky elements: where it
  would sit is hit-tested for them, and it moves to the other side or starts as its pill (on DEX Screener, the pair
  panel's Watchlist, Alerts and trade buttons). A spot once chosen is kept while the page scrolls, unless a fixed
  element or iframe arrives on it.

## 0.1.0 (never published)

First version. Chrome and Firefox (Manifest V3). Cards on DEX Screener (Robinhood Chain and Base), Pons launchpad pages
and the Robinhood Chain and Base Blockscout explorers, from HEY Research Lab's `/api/v1/scan` and `/api/v1/builder`.
The card moves away from the page's own fixed controls and iframes (cookie banners, "verify you are human" checks) and
waits as a pill when no spot is free; minimising is remembered per site. On DEX Screener the token is read from the
pair data the page embeds (the share image names the pair, not the token), and the card puts itself back when a page
redraws its document.

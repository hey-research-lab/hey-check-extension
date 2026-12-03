# Changelog

## 0.1.0 (unreleased)

First version. Chrome and Firefox (Manifest V3). Cards on DEX Screener (Robinhood Chain and Base), Pons launchpad pages
and the Robinhood Chain and Base Blockscout explorers, from HEY Research Lab's `/api/v1/scan` and `/api/v1/builder`.
The card moves away from the page's own fixed controls and iframes (cookie banners, "verify you are human" checks) and
waits as a pill when no spot is free; minimising is remembered per site. On DEX Screener the token is read from the
pair data the page embeds (the share image names the pair, not the token), and the card puts itself back when a page
redraws its document.

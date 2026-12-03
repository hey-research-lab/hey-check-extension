# Security policy

## Reporting a vulnerability

Please email hi@heyresearch.xyz with "security" in the subject (the contact published at
<https://heyresearch.xyz/.well-known/security.txt>). If this repository's Security tab offers "Report a vulnerability",
you can report there privately instead. Do not open a public issue. We aim to acknowledge within 3 working days. There
is no bug bounty for this repository.

## Scope

HEY Check is a read-only client of HEY Research Lab's public API that draws one card on a page.

- **Network:** HTTPS GET requests to `https://heyresearch.xyz` only, from the background worker: `/api/v1/scan` and,
  when the scan found a project, `/api/v1/builder`. No cookies or credentials, no referrer, no redirect followed (a 3xx
  is a failure), abandoned after 8 seconds, an answer over 256 KiB not read. It never fetches a URL found in an answer.
- **Untrusted page:** the token address is read from the page address and, on DEX Screener and Blockscout, from the
  page's link addresses, the address titles DEX Screener puts on token symbols and the pair data DEX Screener embeds
  in its own inline script; only a well-formed 40-hex address on a covered chain is used, and an
  ambiguous page gets no card.
- **Untrusted answer:** parsed as JSON and refused if it carries a `__proto__`, `constructor` or `prototype` key; every
  field is checked for its type; text is stripped of control, invisible and direction-override characters and
  bounded; the card sets text with `textContent` only; a link is drawn only when its origin is
  `https://heyresearch.xyz`.
- **Isolation:** the card lives in its own shadow root; the extension exposes no web-accessible resources and runs no
  remote code.

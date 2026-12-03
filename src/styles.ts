/**
 * The card's styles, inside its own shadow root so the host page and the card never style each other. HEY's V2 tokens:
 * a cool ground, opaque surfaces, hairline borders, the HEY lime for the one action, labelled status colours.
 * Light by default; dark when the page is dark (`data-theme`) or, with no reading of the page, when the system is.
 */
export const CARD_CSS = `
:host {
  all: initial;
  --x-surface: #ffffff;
  --x-subtle: #f5f6f8;
  --x-ink: #0b0e11;
  --x-secondary: #464d57;
  --x-muted: #59616c;
  --x-border: #e1e4e8;
  --x-border-strong: #c9ced5;
  --x-brand: #c2fb03;
  --x-on-brand: #0b0e11;
  --x-brand-edge: #5c7a00;
  --x-verify: #2b52bd;
  --x-verify-bg: #eaf0fc;
  --x-warning: #87560c;
  --x-warning-bg: #fbf1dd;
  --x-error: #b3261e;
  --x-focus: #2b52bd;
  --x-shadow: 0 12px 32px -12px rgba(11, 14, 17, 0.28), 0 2px 6px rgba(11, 14, 17, 0.08);
  --x-shipping: #106b33; --x-shipping-bg: #e7f4ea;
  --x-active: #1d7457; --x-active-bg: #e6f3ed;
  --x-resumed: #2b5cbd; --x-resumed-bg: #e9effb;
  --x-quiet: #87560c; --x-quiet-bg: #fbf1dd;
  --x-dormant: #565f6c; --x-dormant-bg: #eef0f3;
  --x-unknown: #56606d; --x-unknown-bg: #eef0f3;
  color-scheme: light;
}
:host([data-theme="dark"]) {
  --x-surface: #14181d;
  --x-subtle: #1b2026;
  --x-ink: #eef1f4;
  --x-secondary: #aab2bd;
  --x-muted: #939ca8;
  --x-border: #272d35;
  --x-border-strong: #3a424d;
  --x-brand-edge: #c2fb03;
  --x-verify: #93adff;
  --x-verify-bg: #18213a;
  --x-warning: #e0b457;
  --x-warning-bg: #2a2416;
  --x-error: #ff8a80;
  --x-focus: #93adff;
  --x-shadow: 0 16px 40px -12px rgba(0, 0, 0, 0.7), 0 2px 6px rgba(0, 0, 0, 0.4);
  --x-shipping: #4ade80; --x-shipping-bg: #13281b;
  --x-active: #5fd3a6; --x-active-bg: #132620;
  --x-resumed: #8ab4ff; --x-resumed-bg: #18213a;
  --x-quiet: #e0b457; --x-quiet-bg: #2a2416;
  --x-dormant: #a2abb7; --x-dormant-bg: #1e232a;
  --x-unknown: #a0a9b5; --x-unknown-bg: #1e232a;
  color-scheme: dark;
}
@media (prefers-color-scheme: dark) {
  :host(:not([data-theme])) {
    --x-surface: #14181d;
    --x-subtle: #1b2026;
    --x-ink: #eef1f4;
    --x-secondary: #aab2bd;
    --x-muted: #939ca8;
    --x-border: #272d35;
    --x-border-strong: #3a424d;
    --x-brand-edge: #c2fb03;
    --x-verify: #93adff;
    --x-verify-bg: #18213a;
    --x-warning: #e0b457;
    --x-warning-bg: #2a2416;
    --x-error: #ff8a80;
    --x-focus: #93adff;
    --x-shadow: 0 16px 40px -12px rgba(0, 0, 0, 0.7), 0 2px 6px rgba(0, 0, 0, 0.4);
    --x-shipping: #4ade80; --x-shipping-bg: #13281b;
    --x-active: #5fd3a6; --x-active-bg: #132620;
    --x-resumed: #8ab4ff; --x-resumed-bg: #18213a;
    --x-quiet: #e0b457; --x-quiet-bg: #2a2416;
    --x-dormant: #a2abb7; --x-dormant-bg: #1e232a;
    --x-unknown: #a0a9b5; --x-unknown-bg: #1e232a;
    color-scheme: dark;
  }
}
* { box-sizing: border-box; }
.wrap {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 2147483000;
  width: 320px;
  max-width: calc(100vw - 32px);
  font: 13px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  color: var(--x-ink);
  -webkit-font-smoothing: antialiased;
  font-variant-numeric: tabular-nums;
  text-align: left;
}
.wrap.inline { position: static; }
.card {
  background: var(--x-surface);
  border: 1px solid var(--x-border);
  border-radius: 14px;
  box-shadow: var(--x-shadow);
  overflow: hidden;
}
.bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 6px 6px 12px;
  border-bottom: 1px solid var(--x-border);
  background: var(--x-subtle);
}
.mark { width: 17px; height: 16px; display: block; flex: none; }
.product { font-weight: 600; font-size: 12px; letter-spacing: 0.01em; color: var(--x-secondary); flex: 1; min-width: 0; }
.icon-btn {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--x-muted);
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: inline-grid;
  place-items: center;
  cursor: pointer;
  padding: 0;
}
.icon-btn:hover { background: var(--x-border); color: var(--x-ink); }
.icon-btn svg { width: 16px; height: 16px; }
.body { padding: 14px 16px 14px; }
.title-row { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 8px; }
.title { margin: 0; font-size: 15px; line-height: 1.3; font-weight: 650; overflow-wrap: anywhere; }
.badge {
  font-size: 11px;
  font-weight: 600;
  color: var(--x-verify);
  background: var(--x-verify-bg);
  border-radius: 999px;
  padding: 1px 8px;
  white-space: nowrap;
}
.disclaimer { margin: 4px 0 0; font-size: 12px; color: var(--x-muted); }
.status { margin-top: 10px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 12px;
  border-radius: 999px;
  padding: 3px 10px 3px 8px;
  color: var(--tone);
  background: var(--tone-bg);
}
.chip .dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; flex: none; }
.tone-shipping { --tone: var(--x-shipping); --tone-bg: var(--x-shipping-bg); }
.tone-active { --tone: var(--x-active); --tone-bg: var(--x-active-bg); }
.tone-resumed { --tone: var(--x-resumed); --tone-bg: var(--x-resumed-bg); }
.tone-quiet { --tone: var(--x-quiet); --tone-bg: var(--x-quiet-bg); }
.tone-dormant { --tone: var(--x-dormant); --tone-bg: var(--x-dormant-bg); }
.tone-unknown, .tone-neutral, .tone-error { --tone: var(--x-unknown); --tone-bg: var(--x-unknown-bg); }
.reason { font-size: 12px; color: var(--x-secondary); }
.help { margin: 6px 0 0; font-size: 12px; color: var(--x-muted); }
.para { margin: 8px 0 0; color: var(--x-secondary); overflow-wrap: anywhere; }
.para:first-child { margin-top: 0; }
.rows { margin: 12px 0 0; padding: 0; display: grid; gap: 10px; }
.row { display: grid; gap: 1px; }
.row dt { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--x-muted); }
.row dd { margin: 0; overflow-wrap: anywhere; }
.detail { display: block; font-size: 12px; color: var(--x-muted); }
.detail a { color: var(--x-ink); font-weight: 600; text-decoration: underline; text-underline-offset: 2px; text-decoration-color: var(--x-border-strong); }
.detail a:hover { text-decoration-color: currentColor; }
.cta {
  margin-top: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 38px;
  border-radius: 10px;
  font-weight: 650;
  font-size: 13px;
  text-decoration: none;
  color: var(--x-on-brand);
  background: var(--x-brand);
  border: 1px solid var(--x-brand-edge);
  cursor: pointer;
  width: 100%;
  font-family: inherit;
}
.cta:hover { filter: brightness(0.96); }
.cta.quiet { background: transparent; color: var(--x-ink); border-color: var(--x-border-strong); }
.footer { margin: 12px 0 0; font-size: 11px; line-height: 1.4; color: var(--x-muted); }
.pill {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  min-height: 36px;
  padding: 6px 14px 6px 10px;
  border-radius: 999px;
  border: 1px solid var(--x-border);
  background: var(--x-surface);
  color: var(--x-ink);
  box-shadow: var(--x-shadow);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.wrap { display: flex; flex-direction: column; align-items: flex-end; pointer-events: none; }
.wrap > * { pointer-events: auto; }
.wrap[data-side="left"] { align-items: flex-start; }
.wrap.inline { display: block; }
.wrap > .card { width: 100%; }
.pill span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.skeleton { height: 10px; border-radius: 6px; background: var(--x-subtle); margin-top: 10px; }
.skeleton.short { width: 55%; }
a:focus-visible, button:focus-visible { outline: 2px solid var(--x-focus); outline-offset: 2px; }
@media (max-width: 480px) {
  .wrap:not(.inline) { right: 8px; left: 8px; bottom: 8px; width: auto; max-width: none; }
}
@media (prefers-reduced-motion: no-preference) {
  .card { animation: in 160ms ease-out; }
  @keyframes in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
}
`;

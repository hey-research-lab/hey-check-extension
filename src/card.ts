import markDark from '../assets/hey-mark-dark.png';
import markLight from '../assets/hey-mark.png';
import type { Placement } from './placement.ts';
import { CARD_CSS } from './styles.ts';
import type { CardView } from './view.ts';
import { WORDS } from './words.ts';

/**
 * Draws a `CardView` into a shadow root. Text is only ever set with `textContent` and every link was checked by
 * `api.ts` to point at heyresearch.xyz, so nothing from an answer can become markup.
 */

export type CardActions = {
  onRetry: () => void;
  onClose: () => void;
  /** The reader minimised or opened the card (remembered per site by the content script). */
  onMinimise?: (minimised: boolean) => void;
};

const SVG_NS = 'http://www.w3.org/2000/svg';

function icon(paths: string[]): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function link(label: string, url: string, className?: string): HTMLAnchorElement {
  const a = el('a', className, label);
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

function iconButton(label: string, paths: string[], onClick: () => void): HTMLButtonElement {
  const button = el('button', 'icon-btn');
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.title = label;
  button.append(icon(paths));
  button.addEventListener('click', onClick);
  return button;
}

/** The first sentence of a help text: the card stays short, and the full text is on HEY's page. */
function firstSentence(text: string): string {
  const match = /^.+?[.!?](\s|$)/.exec(text);
  return (match ? match[0] : text).trim();
}

export class CheckCard {
  readonly host: HTMLElement;
  private readonly root: ShadowRoot;
  private readonly wrap: HTMLDivElement;
  private minimised = false;
  private view: CardView | null = null;
  private readonly actions: CardActions;

  constructor(actions: CardActions, options: { inline?: boolean; theme?: 'light' | 'dark' | null } = {}) {
    this.actions = actions;
    this.host = document.createElement('hey-check-card');
    this.host.setAttribute('data-hey-check', '');
    if (options.theme) this.host.setAttribute('data-theme', options.theme);
    this.root = this.host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = CARD_CSS;
    this.wrap = el('div', options.inline ? 'wrap inline' : 'wrap');
    this.root.append(style, this.wrap);
  }

  setTheme(theme: 'light' | 'dark' | null): void {
    if (theme) this.host.setAttribute('data-theme', theme);
    else this.host.removeAttribute('data-theme');
  }

  render(view: CardView): void {
    this.view = view;
    this.draw();
  }

  get isMinimised(): boolean {
    return this.minimised;
  }

  /** Minimise or open the card without the reader asking (a remembered choice, or no free spot on the page). */
  setMinimised(minimised: boolean): void {
    if (this.minimised === minimised) return;
    this.minimised = minimised;
    this.draw();
  }

  /** The size of what is drawn now (the card or its pill), for placement. */
  size(): { width: number; height: number } {
    const rect = (this.wrap.firstElementChild ?? this.wrap).getBoundingClientRect();
    return { width: rect.width || 320, height: rect.height || 160 };
  }

  /** Where the card sits; the CSS keeps the narrow-screen layout. */
  place(placement: Placement): void {
    const style = this.wrap.style;
    style.bottom = `${placement.bottom}px`;
    if (placement.side === 'right' || placement.side === 'full') {
      style.removeProperty('left');
      style.removeProperty('right');
    } else {
      style.left = `${Math.max(0, Math.round(placement.left))}px`;
      style.right = 'auto';
    }
    this.wrap.dataset['side'] = placement.side === 'right' || placement.side === 'full' ? placement.side : 'left';
  }

  restore(): void {
    this.minimised = false;
    this.draw();
  }

  private draw(): void {
    const view = this.view;
    this.wrap.replaceChildren();
    if (!view) return;
    if (this.minimised) {
      const pill = el('button', 'pill');
      pill.type = 'button';
      pill.setAttribute('aria-label', `${WORDS.expand}: ${view.summary}`);
      pill.append(this.mark(), el('span', undefined, `${WORDS.product} · ${view.summary}`));
      pill.addEventListener('click', () => {
        this.minimised = false;
        this.actions.onMinimise?.(false);
        this.draw();
      });
      this.wrap.append(pill);
      return;
    }

    const card = el('section', 'card');
    card.setAttribute('role', 'region');
    card.setAttribute('aria-label', WORDS.regionLabel);

    const bar = el('header', 'bar');
    bar.append(
      this.mark(),
      el('span', 'product', WORDS.product),
      iconButton(WORDS.minimise, ['M3.5 8h9'], () => {
        this.minimised = true;
        this.actions.onMinimise?.(true);
        this.draw();
      }),
      iconButton(WORDS.close, ['M4 4l8 8', 'M12 4l-8 8'], this.actions.onClose),
    );

    const body = el('div', 'body');
    body.setAttribute('aria-live', 'polite');
    body.setAttribute('aria-busy', view.state === 'loading' ? 'true' : 'false');

    if (view.state === 'loading') {
      body.append(el('p', 'para', view.paragraphs[0] ?? WORDS.loading), el('div', 'skeleton'), el('div', 'skeleton short'));
    } else {
      const titleRow = el('div', 'title-row');
      titleRow.append(el('h2', 'title', view.title));
      if (view.badge) titleRow.append(el('span', 'badge', view.badge));
      body.append(titleRow);
      if (view.disclaimer) body.append(el('p', 'disclaimer', view.disclaimer));

      if (view.status) {
        const status = el('div', `status tone-${view.status.tone}`);
        const chip = el('span', 'chip');
        chip.append(el('span', 'dot'), el('span', undefined, view.status.head));
        if (view.status.help) chip.title = view.status.help;
        status.append(chip);
        if (view.status.reason) status.append(el('span', 'reason', view.status.reason));
        body.append(status);
        if (view.status.help && view.status.tone === 'unknown') body.append(el('p', 'help', firstSentence(view.status.help)));
      }

      if (view.paragraphs.length > 0) {
        const block = el('div');
        block.style.marginTop = view.status ? '10px' : '6px';
        for (const text of view.paragraphs) block.append(el('p', 'para', text));
        body.append(block);
      }

      if (view.rows.length > 0) {
        const rows = el('dl', 'rows');
        for (const row of view.rows) {
          const item = el('div', 'row');
          const dd = el('dd', undefined, row.text);
          if (row.detail || row.link) {
            const detail = el('span', 'detail', row.detail ?? '');
            if (row.link) {
              if (row.detail) detail.append(' · ');
              detail.append(link(row.link.label, row.link.url));
            }
            dd.append(detail);
          }
          item.append(el('dt', undefined, row.head), dd);
          rows.append(item);
        }
        body.append(rows);
      }

      if (view.cta) {
        const cta = link(`${view.cta.label} →`, view.cta.url, view.state === 'builder' ? 'cta' : 'cta quiet');
        body.append(cta);
      } else if (view.retry) {
        const retry = el('button', 'cta quiet', WORDS.retry);
        retry.type = 'button';
        retry.addEventListener('click', this.actions.onRetry);
        body.append(retry);
      }
      if (view.footer) body.append(el('p', 'footer', view.footer));
    }

    card.append(bar, body);
    this.wrap.append(card);
  }

  private mark(): HTMLImageElement {
    const img = el('img', 'mark');
    const dark = this.host.getAttribute('data-theme') === 'dark' || (!this.host.hasAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
    img.src = dark ? markDark : markLight;
    img.alt = '';
    img.width = 17;
    img.height = 16;
    return img;
  }
}

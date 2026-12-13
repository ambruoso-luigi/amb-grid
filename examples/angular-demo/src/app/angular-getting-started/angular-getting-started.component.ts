import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { copy, steps } from './angular-getting-started.content';
import { demoIcons } from '../../../../../src/demo/demo-icons.js';

type CopyState = 'idle' | 'success' | 'error';
type Token = { text: string; kind: string };

// Tokenize only matched spans and retain every intervening character unchanged.
function highlight(source: string): Token[] {
  const pattern = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|@[A-Za-z_$][\w$]*|\b(?:abstract|as|async|await|boolean|class|const|else|export|extends|false|from|function|if|implements|import|interface|let|new|null|number|object|private|readonly|return|string|this|throw|true|type|typeof|undefined|void)\b|\bAMB\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*(?=\s*(?:<[^\n;{}]*>)?\s*\()/g;
  const tokens: Token[] = [];
  let position = 0;
  for (const match of source.matchAll(pattern)) {
    const index = match.index;
    if (index > position) tokens.push({ text: source.slice(position, index), kind: 'plain' });
    const text = match[0];
    const kind = text.startsWith('//') || text.startsWith('/*') ? 'comment'
      : /^[\x27\x22`]/.test(text) ? 'string' : text === 'AMB' ? 'api'
      : /^\d/.test(text) ? 'number' : text.startsWith('@') ? 'keyword'
      : /^(abstract|as|async|await|boolean|class|const|else|export|extends|false|from|function|if|implements|import|interface|let|new|null|number|object|private|readonly|return|string|this|throw|true|type|typeof|undefined|void)$/.test(text) ? 'keyword' : 'function';
    tokens.push({ text, kind });
    position = index + text.length;
  }
  if (position < source.length) tokens.push({ text: source.slice(position), kind: 'plain' });
  return tokens;
}

function inlineText(text: string) {
  const technical = /((?<![\w$])(?:AMB\.formatters\.calculation\(\)|Observable<MarketTickEvent>|calculatePortfolioTotals\(\)|instrumentSelectionPatch|getDataCount\('active'\)|PortfolioGridComponent|afterDialogSelection|AMB\.multifieldLookup|SimulatedMarketFeed|refreshLiveCells\(\)|recalcPortfolio\(\)|dependentColumn\(\)|getCellElement\(\)|ngAfterViewInit|MarketTickEvent|MarketSimulator|paintLiveCell\(\)|paintTimeline\(\)|refreshFilter\(\)|masterColumn\(\)|applyFilters\(\)|matchesFilters|interval\(900\)|profitSummary|allHoldings\(\)|clearFilter\(\)|Subscription|historyFor\(\)|instrumentId|ngOnDestroy|startFeed\(\)|applyRecord|setFilter\(\)|@ViewChild|AMB\.lookup|ElementRef|tableBuilt|stopFeed\(\)|quoteFor\(\)|AMB\.table|gridReady|getData\(\)|formatter|recalc\(\)|filter\(\)|topCalc|pipe\(\)|ticker|map\(\))(?![\w$]))/g;
  return text.split(technical).map((part, index) => ({ text: part, code: index % 2 === 1 })).filter(part => part.text);
}

@Component({
  selector: 'app-angular-getting-started',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './angular-getting-started.component.css',
  template: `
    <section id="angular-getting-started" class="angular-start-guide" aria-labelledby="angular-start-title">
      <header class="guide-intro">
        <p class="kicker">ANGULAR · TYPESCRIPT · RXJS</p>
        <h2 id="angular-start-title">{{ copy[language()].title }}</h2>
        <p>{{ copy[language()].intro }}</p>
        <p class="install">{{ copy[language()].installPrompt }} <a href="/install/">{{ copy[language()].installLink }}</a></p>
      </header>
      <ol>
        @for (step of steps; track $index; let index = $index) {
          <li>
            <div class="step-description">
              <div class="step-heading"><span class="number" aria-hidden="true">{{ index + 1 }}</span>
                <h3 [id]="'angular-start-step-' + index">{{ step[language()].title }}</h3>
              </div>
              @for (paragraph of step.paragraphs[language()]; track $index) {
                <p>@for (part of paragraph; track $index) { @if (part.code) { <code>{{ part.text }}</code> } @else { {{ part.text }} } }</p>
              }
              <p>@for (part of step.notes[language()]; track $index) { @if (part.code) { <code>{{ part.text }}</code> } @else { {{ part.text }} } }</p>
            </div>
            <div class="code-panels">
              @for (block of step.panels; track $index; let blockIndex = $index) {
                <section class="code-panel" [attr.aria-labelledby]="'angular-start-panel-' + index + '-' + blockIndex">
                  <div class="panel-header">
                    <h4 [id]="'angular-start-panel-' + index + '-' + blockIndex">{{ block.title[language()] }} <span>· {{ block.technology }}</span></h4>
                    <button type="button" class="copy-button" [attr.data-status]="block.status()" [attr.aria-label]="copyLabel(block.status()) + ': ' + block.title[language()]" (click)="copyPanel(block)">
                      @if (block.status() === 'success') {
                        <svg aria-hidden="true" focusable="false" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path [attr.d]="checkIcon[0][1]['d']" /></svg>
                      } @else {
                        <svg aria-hidden="true" focusable="false" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect [attr.width]="copyIcon[0][1]['width']" [attr.height]="copyIcon[0][1]['height']" [attr.x]="copyIcon[0][1]['x']" [attr.y]="copyIcon[0][1]['y']" [attr.rx]="copyIcon[0][1]['rx']" [attr.ry]="copyIcon[0][1]['ry']"/><path [attr.d]="copyIcon[1][1]['d']"/></svg>
                      }
                      <span>{{ copyLabel(block.status()) }}</span>
                    </button>
                    <span class="visually-hidden" aria-live="polite" aria-atomic="true">{{ block.status() === 'idle' ? '' : copyLabel(block.status()) + ': ' + block.title[language()] }}</span>
                  </div>
                  <pre tabindex="0" [attr.aria-labelledby]="'angular-start-panel-' + index + '-' + blockIndex"><code>@for (token of block.tokens; track $index) {<span [class]="'token-' + token.kind">{{ token.text }}</span>}</code></pre>
                </section>
              }
            </div>
          </li>
        }
      </ol>
    </section>
  `,
})
export class AngularGettingStartedComponent {
  readonly language = input<'it' | 'en'>('it');
  readonly copy = copy;
  readonly copyIcon = demoIcons['copy'] as [[string, Record<string, string>], [string, Record<string, string>]];
  readonly checkIcon = demoIcons['check'] as [[string, Record<string, string>]];
  private alive = true;
  readonly steps = steps.map(step => ({
    ...step,
    paragraphs: { it: step.it.paragraphs.map(inlineText), en: step.en.paragraphs.map(inlineText) },
    notes: { it: inlineText(step.it.note), en: inlineText(step.en.note) },
    panels: step.panels.map(panel => ({ ...panel, tokens: highlight(panel.code), status: signal<CopyState>('idle'), sequence: 0, timer: null as ReturnType<typeof setTimeout> | null })),
  }));

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.alive = false;
      for (const step of this.steps) for (const panel of step.panels) {
        panel.sequence++;
        if (panel.timer !== null) clearTimeout(panel.timer);
        panel.timer = null;
      }
    });
  }

  copyLabel(state: CopyState): string {
    const labels = this.language() === 'it'
      ? { idle: 'Copia', success: 'Copiato', error: 'Copia non riuscita' }
      : { idle: 'Copy', success: 'Copied', error: 'Copy failed' };
    return labels[state];
  }

  async copyPanel(panel: (typeof this.steps)[number]['panels'][number]): Promise<void> {
    const sequence = ++panel.sequence;
    if (panel.timer !== null) clearTimeout(panel.timer);
    panel.timer = null;
    panel.status.set('idle');
    let state: CopyState = 'error';
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(panel.code);
      state = 'success';
    } catch { /* Clipboard may be unavailable or permission denied. */ }
    if (!this.alive || panel.sequence !== sequence) return;
    panel.status.set(state);
    panel.timer = setTimeout(() => {
      if (this.alive && panel.sequence === sequence) panel.status.set('idle');
      panel.timer = null;
    }, 1600);
  }
}

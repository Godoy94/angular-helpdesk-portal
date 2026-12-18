import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArticleDetail, HelpdeskApi } from '../../core/api.service';
import { helpfulRate } from '../../core/kb';
import { CATEGORY_LABELS } from '../../core/models';
import { Vote } from '../../core/mock-backend';

@Component({
  selector: 'app-article-viewer',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/base-conhecimento" class="back">← Voltar para a base de conhecimento</a>

    @if (loading()) {
      <p role="status">Carregando artigo…</p>
    } @else if (notFound()) {
      <section class="card state">
        <h1>Artigo não encontrado</h1>
        <a routerLink="/base-conhecimento" class="btn btn-primary">Ver todos os artigos</a>
      </section>
    } @else if (article(); as a) {
      <article class="card content">
        <span class="badge">{{ categoryLabels[a.category] }}</span>
        <h1>{{ a.title }}</h1>
        <p class="muted">{{ a.summary }}</p>
        <p class="muted small">{{ a.views }} visualizações</p>

        <h2>Passo a passo</h2>
        <ol class="steps">
          @for (step of a.steps; track $index) {
            <li>{{ step }}</li>
          }
        </ol>

        <section class="vote" aria-labelledby="voto-titulo">
          <h2 id="voto-titulo">Este artigo foi útil?</h2>
          <div class="vote-actions">
            <button type="button" class="btn" [class.btn-primary]="a.vote === 'sim'" [class.btn-ghost]="a.vote !== 'sim'" [attr.aria-pressed]="a.vote === 'sim'" (click)="vote('sim')">👍 Sim ({{ a.helpful }})</button>
            <button type="button" class="btn" [class.btn-primary]="a.vote === 'nao'" [class.btn-ghost]="a.vote !== 'nao'" [attr.aria-pressed]="a.vote === 'nao'" (click)="vote('nao')">👎 Não ({{ a.notHelpful }})</button>
          </div>
          <p class="muted small" role="status" aria-live="polite">
            @if (a.vote) { Obrigado pelo seu feedback! }
            @if (rate(a) !== null) { {{ rate(a) }}% dos leitores acharam este artigo útil. }
          </p>
        </section>

        <footer class="help">
          <p>Não resolveu seu problema?</p>
          <a routerLink="/novo" class="btn btn-primary">Abrir um chamado</a>
        </footer>
      </article>
    }
  `,
  styles: `
    .back { display: inline-block; margin-bottom: 12px; text-decoration: none; font-weight: 600; }
    .content { padding: 28px; max-width: 820px; display: grid; gap: 8px; }
    .content h1 { margin-top: 6px; }
    .content p { margin: 0; }
    .content h2 { font-size: 1.05rem; margin-top: 18px; }
    .badge { justify-self: start; }
    .small { font-size: 0.82rem; }
    .steps { margin: 8px 0 0; padding-left: 0; list-style: none; counter-reset: step; display: grid; gap: 10px; }
    .steps li { counter-increment: step; position: relative; padding: 10px 12px 10px 48px; background: var(--surface-2); border-radius: 10px; }
    .steps li::before { content: counter(step); position: absolute; left: 12px; top: 9px; width: 26px; height: 26px; border-radius: 50%; background: var(--primary); color: var(--on-primary); display: grid; place-items: center; font-weight: 700; font-size: 0.82rem; }
    .vote { border-top: 1px solid var(--border); margin-top: 18px; padding-top: 6px; }
    .vote-actions { display: flex; gap: 10px; margin: 10px 0; flex-wrap: wrap; }
    .help { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--border); }
    .state { padding: 32px; text-align: center; display: grid; gap: 12px; justify-items: center; }
  `,
})
export class ArticleViewer {
  readonly slug = input.required<string>();
  private readonly api = inject(HelpdeskApi);

  readonly article = signal<ArticleDetail | null>(null);
  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly categoryLabels = CATEGORY_LABELS;

  constructor() {
    effect(() => {
      const slug = this.slug();
      this.loading.set(true);
      this.notFound.set(false);
      this.api.getArticle(slug).subscribe({
        next: (article) => {
          this.article.set(article);
          this.loading.set(false);
        },
        error: () => {
          this.notFound.set(true);
          this.loading.set(false);
        },
      });
    });
  }

  vote(vote: Vote): void {
    const current = this.article();
    if (!current) return;
    this.api.voteArticle(current.slug, vote).subscribe((updated) => {
      this.article.set({ ...current, ...updated });
    });
  }

  rate(article: ArticleDetail): number | null {
    return helpfulRate(article);
  }
}

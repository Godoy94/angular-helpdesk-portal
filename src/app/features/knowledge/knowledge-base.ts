import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HelpdeskApi } from '../../core/api.service';
import { helpfulRate, searchArticles } from '../../core/kb';
import { CATEGORIES, CATEGORY_LABELS, Category, KbArticle } from '../../core/models';

@Component({
  selector: 'app-knowledge-base',
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Base de Conhecimento</h1>
        <p>Artigos de autoatendimento para resolver os problemas mais comuns sem abrir um chamado.</p>
      </div>
    </header>

    <section class="card toolbar" aria-label="Busca na base de conhecimento">
      <div class="field grow">
        <label for="kb-busca">Buscar artigos</label>
        <input id="kb-busca" type="search" placeholder="Ex.: senha, VPN, impressora" [ngModel]="query()" (ngModelChange)="query.set($event)" />
      </div>
      <div class="field">
        <label for="kb-categoria">Categoria</label>
        <select id="kb-categoria" [ngModel]="category()" (ngModelChange)="category.set($event)">
          <option value="">Todas</option>
          @for (c of categories; track c) {<option [value]="c">{{ categoryLabels[c] }}</option>}
        </select>
      </div>
    </section>

    <p class="muted count" role="status" aria-live="polite">{{ loading() ? 'Carregando artigos…' : results().length + ' artigo(s) encontrado(s)' }}</p>

    @for (group of groups(); track group.category) {
      <section class="group" [attr.aria-labelledby]="'grp-' + group.category">
        <h2 [id]="'grp-' + group.category">{{ categoryLabels[group.category] }}</h2>
        <ul class="articles">
          @for (a of group.articles; track a.id) {
            <li class="card article">
              <h3><a [routerLink]="['/base-conhecimento', a.slug]">{{ a.title }}</a></h3>
              <p class="muted">{{ a.summary }}</p>
              <p class="meta muted">
                <span>{{ a.views }} visualizações</span>
                @if (rate(a) !== null) {<span>· {{ rate(a) }}% acharam útil</span>}
              </p>
            </li>
          }
        </ul>
      </section>
    } @empty {
      @if (!loading()) {
        <div class="card empty">
          <p>Nenhum artigo encontrado. Que tal <a routerLink="/novo">abrir um chamado</a>?</p>
        </div>
      }
    }
  `,
  styles: `
    .toolbar { display: flex; gap: 14px; padding: 16px; align-items: end; flex-wrap: wrap; }
    .grow { flex: 1; min-width: 220px; }
    .count { margin: 14px 2px; font-size: 0.9rem; }
    .group { margin-bottom: 24px; }
    .group h2 { font-size: 1.05rem; margin-bottom: 12px; }
    .articles { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
    .article { padding: 16px; display: grid; gap: 6px; }
    .article h3 { font-size: 1rem; }
    .article h3 a { color: var(--text); text-decoration: none; }
    .article h3 a:hover { color: var(--primary); }
    .article p { margin: 0; }
    .meta { font-size: 0.8rem; display: flex; gap: 6px; }
    .empty { padding: 28px; text-align: center; }
  `,
})
export class KnowledgeBase {
  private readonly api = inject(HelpdeskApi);

  readonly categories = CATEGORIES;
  readonly categoryLabels = CATEGORY_LABELS;
  readonly articles = signal<KbArticle[]>([]);
  readonly loading = signal(true);
  readonly query = signal('');
  readonly category = signal<Category | ''>('');

  readonly results = computed(() => searchArticles(this.articles(), this.query(), this.category()));

  readonly groups = computed(() =>
    CATEGORIES.map((category) => ({
      category,
      articles: this.results().filter((a) => a.category === category),
    })).filter((g) => g.articles.length > 0),
  );

  constructor() {
    this.api.listArticles().subscribe({
      next: (articles) => {
        this.articles.set(articles);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  rate(article: KbArticle): number | null {
    return helpfulRate(article);
  }
}

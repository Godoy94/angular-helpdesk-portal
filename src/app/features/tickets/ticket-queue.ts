import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ClockService } from '../../core/clock.service';
import { applyFilters, countActiveFilters, filtersFromParams, filtersToParams } from '../../core/filters';
import {
  AGENTS,
  CATEGORIES,
  CATEGORY_LABELS,
  EMPTY_FILTERS,
  PRIORITIES,
  PRIORITY_LABELS,
  SORT_KEYS,
  SORT_LABELS,
  STATUSES,
  STATUS_LABELS,
  SortKey,
  TicketFilters,
  agentName,
} from '../../core/models';
import { TicketStore } from '../../core/ticket.store';
import { SlaBadge } from '../../shared/sla-badge';

@Component({
  selector: 'app-ticket-queue',
  imports: [FormsModule, RouterLink, DatePipe, SlaBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Fila de Chamados</h1>
        <p>Os filtros ficam sincronizados com a URL — compartilhe o link para reproduzir a mesma visão.</p>
      </div>
      <a routerLink="/novo" class="btn btn-primary">+ Abrir chamado</a>
    </header>

    <section class="card filters" aria-labelledby="filtros-titulo">
      <h2 id="filtros-titulo" class="sr-only">Filtros</h2>
      <div class="field search">
        <label for="f-busca">Buscar por texto ou protocolo</label>
        <input
          id="f-busca"
          type="search"
          placeholder="Ex.: ATD-2026-0042, VPN, Marina"
          [ngModel]="filters().q"
          (ngModelChange)="update({ q: $event })"
        />
      </div>
      <div class="field">
        <label for="f-status">Status</label>
        <select id="f-status" [ngModel]="filters().status" (ngModelChange)="update({ status: $event })">
          <option value="">Todos</option>
          @for (s of statuses; track s) {<option [value]="s">{{ statusLabels[s] }}</option>}
        </select>
      </div>
      <div class="field">
        <label for="f-prioridade">Prioridade</label>
        <select id="f-prioridade" [ngModel]="filters().priority" (ngModelChange)="update({ priority: $event })">
          <option value="">Todas</option>
          @for (p of priorities; track p) {<option [value]="p">{{ priorityLabels[p] }}</option>}
        </select>
      </div>
      <div class="field">
        <label for="f-categoria">Categoria</label>
        <select id="f-categoria" [ngModel]="filters().category" (ngModelChange)="update({ category: $event })">
          <option value="">Todas</option>
          @for (c of categories; track c) {<option [value]="c">{{ categoryLabels[c] }}</option>}
        </select>
      </div>
      <div class="field">
        <label for="f-responsavel">Responsável</label>
        <select id="f-responsavel" [ngModel]="filters().assignee" (ngModelChange)="update({ assignee: $event })">
          <option value="">Todos</option>
          <option value="none">Não atribuído</option>
          @for (a of agents; track a.id) {<option [value]="a.id">{{ a.name }}</option>}
        </select>
      </div>
      <div class="field">
        <label for="f-ordenar">Ordenar por</label>
        <select id="f-ordenar" [ngModel]="filters().sort" (ngModelChange)="update({ sort: $event })">
          @for (s of sortKeys; track s) {<option [value]="s">{{ sortLabels[s] }}</option>}
        </select>
      </div>
      @if (activeCount() > 0) {
        <button type="button" class="btn btn-ghost clear" (click)="clear()">Limpar filtros ({{ activeCount() }})</button>
      }
    </section>

    <p class="result-count" role="status" aria-live="polite">
      @if (store.loading()) {
        Carregando chamados…
      } @else {
        {{ results().length }} de {{ store.tickets().length }} chamados
      }
    </p>

    @if (store.error(); as err) {
      <p class="error-text" role="alert">{{ err }}</p>
    }

    <div class="card table-wrap">
      <table>
        <caption class="sr-only">Lista de chamados</caption>
        <thead>
          <tr>
            <th scope="col">Protocolo</th>
            <th scope="col">Assunto</th>
            <th scope="col">Status</th>
            <th scope="col">Prioridade</th>
            <th scope="col">Categoria</th>
            <th scope="col">Responsável</th>
            <th scope="col">SLA</th>
            <th scope="col">Aberto em</th>
          </tr>
        </thead>
        <tbody>
          @for (t of results(); track t.id) {
            <tr>
              <td><a [routerLink]="['/chamados', t.protocol]" class="protocol">{{ t.protocol }}</a></td>
              <td class="subject">
                <a [routerLink]="['/chamados', t.protocol]">{{ t.subject }}</a>
                <small class="muted">{{ t.requesterName }}</small>
              </td>
              <td><span class="badge" [class]="'badge status-' + t.status">{{ statusLabels[t.status] }}</span></td>
              <td><span class="badge" [class]="'badge prio-' + t.priority">{{ priorityLabels[t.priority] }}</span></td>
              <td>{{ categoryLabels[t.category] }}</td>
              <td>{{ agentName(t.assigneeId) }}</td>
              <td><app-sla-badge [ticket]="t" /></td>
              <td class="nowrap">{{ t.createdAt | date: 'dd/MM HH:mm' }}</td>
            </tr>
          } @empty {
            @if (!store.loading()) {
              <tr>
                <td colspan="8" class="empty">Nenhum chamado encontrado com os filtros atuais.</td>
              </tr>
            }
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .filters { display: grid; grid-template-columns: 2fr repeat(5, minmax(130px, 1fr)); gap: 14px; padding: 16px; align-items: end; }
    .clear { height: 38px; }
    .result-count { color: var(--muted); margin: 14px 2px 10px; font-size: 0.9rem; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    th, td { text-align: left; padding: 12px 14px; border-bottom: 1px solid var(--border); vertical-align: middle; }
    th { font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); background: var(--surface-2); }
    tbody tr:hover { background: var(--surface-2); }
    tbody tr:last-child td { border-bottom: 0; }
    .protocol { font-weight: 700; text-decoration: none; white-space: nowrap; }
    .subject a { color: var(--text); text-decoration: none; font-weight: 600; display: block; }
    .subject a:hover { color: var(--primary); }
    .subject small { display: block; }
    .nowrap { white-space: nowrap; }
    .empty { text-align: center; padding: 36px; color: var(--muted); }
    @media (max-width: 1200px) { .filters { grid-template-columns: repeat(3, 1fr); } .search { grid-column: 1 / -1; } }
    @media (max-width: 640px) { .filters { grid-template-columns: 1fr 1fr; } }
  `,
})
export class TicketQueue {
  readonly store = inject(TicketStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly clock = inject(ClockService);

  readonly statuses = STATUSES;
  readonly priorities = PRIORITIES;
  readonly categories = CATEGORIES;
  readonly sortKeys = SORT_KEYS;
  readonly agents = AGENTS;
  readonly statusLabels = STATUS_LABELS;
  readonly priorityLabels = PRIORITY_LABELS;
  readonly categoryLabels = CATEGORY_LABELS;
  readonly sortLabels = SORT_LABELS;
  readonly agentName = agentName;

  private readonly paramMap = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  /** Filtros derivados da URL (fonte única da verdade). */
  readonly filters = computed<TicketFilters>(() => filtersFromParams(this.paramMap()));
  readonly activeCount = computed(() => countActiveFilters(this.filters()));
  readonly results = computed(() => applyFilters(this.store.tickets(), this.filters(), this.clock.now()));

  constructor() {
    effect(() => {
      this.store.load();
    });
  }

  update(patch: Partial<TicketFilters>): void {
    const next = { ...this.filters(), ...patch };
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: filtersToParams(next),
      replaceUrl: true,
    });
  }

  clear(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: filtersToParams(EMPTY_FILTERS) });
  }

  setSort(sort: SortKey): void {
    this.update({ sort });
  }
}

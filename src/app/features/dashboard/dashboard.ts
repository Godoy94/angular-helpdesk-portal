import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HelpdeskApi } from '../../core/api.service';
import { ClockService } from '../../core/clock.service';
import { Metrics } from '../../core/mock-backend';
import { TicketStatus } from '../../core/models';
import { slaInfo } from '../../core/sla';
import { TicketStore } from '../../core/ticket.store';
import { BarChart, BarDatum, DonutChart, DonutDatum } from '../../shared/charts';
import { SlaBadge } from '../../shared/sla-badge';

const STATUS_COLORS: Record<TicketStatus, string> = {
  aberto: '#3b82f6',
  em_andamento: '#6366f1',
  aguardando_cliente: '#f59e0b',
  resolvido: '#22c55e',
  fechado: '#94a3b8',
};

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, BarChart, DonutChart, SlaBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Painel de SLA & Métricas</h1>
        <p>Visão geral do atendimento de TI, cumprimento de prazos e desempenho da equipe.</p>
      </div>
      <a routerLink="/chamados" class="btn btn-primary">Ver fila de chamados</a>
    </header>

    @if (metrics(); as m) {
      <section class="kpis" aria-label="Indicadores principais">
        <article class="card kpi">
          <span class="kpi-label">Chamados Abertos</span>
          <strong class="kpi-value">{{ m.open }}</strong>
          <small class="muted">de {{ m.total }} chamados no total</small>
        </article>
        <article class="card kpi">
          <span class="kpi-label">Cumprimento de SLA</span>
          <strong class="kpi-value" [class.danger]="m.slaCompliance < 80">{{ m.slaCompliance }}%</strong>
          <small class="muted">{{ m.breached }} em aberto com SLA estourado</small>
        </article>
        <article class="card kpi">
          <span class="kpi-label">Tempo Médio de 1ª Resposta</span>
          <strong class="kpi-value">{{ formatMinutes(m.avgFirstResponseMin) }}</strong>
          <small class="muted">entre abertura e 1ª resposta</small>
        </article>
        <article class="card kpi">
          <span class="kpi-label">Satisfação (CSAT)</span>
          <strong class="kpi-value">{{ m.csat === null ? '—' : m.csat + ' / 5' }}</strong>
          <small class="muted">média das avaliações</small>
        </article>
        <article class="card kpi">
          <span class="kpi-label">Chamados Críticos</span>
          <strong class="kpi-value" [class.danger]="m.critical > 0">{{ m.critical }}</strong>
          <small class="muted">críticos ainda em aberto</small>
        </article>
      </section>

      <div class="charts">
        <section class="card chart-card" aria-labelledby="cat-titulo">
          <h2 id="cat-titulo">Volume de Chamados por Categoria</h2>
          <app-bar-chart [data]="byCategory()" caption="Volume de chamados por categoria" />
        </section>
        <section class="card chart-card" aria-labelledby="status-titulo">
          <h2 id="status-titulo">Distribuição por Status</h2>
          <app-donut-chart [data]="byStatus()" caption="Distribuição de chamados por status" />
        </section>
        <section class="card chart-card" aria-labelledby="agente-titulo">
          <h2 id="agente-titulo">Desempenho por Agente</h2>
          <app-bar-chart [data]="byAgent()" caption="Chamados resolvidos e em aberto por agente" primaryLabel="Resolvidos / fechados" secondaryLabel="Em aberto" />
        </section>
      </div>
    } @else {
      <p role="status">Carregando métricas…</p>
    }

    <section class="card attention" aria-labelledby="atencao-titulo">
      <h2 id="atencao-titulo">Chamados que exigem atenção</h2>
      <ul>
        @for (t of urgent(); track t.id) {
          <li>
            <a [routerLink]="['/chamados', t.protocol]"><strong>{{ t.protocol }}</strong> · {{ t.subject }}</a>
            <app-sla-badge [ticket]="t" />
          </li>
        } @empty {
          <li class="muted">Nenhum chamado com SLA crítico no momento.</li>
        }
      </ul>
    </section>
  `,
  styles: `
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; margin-bottom: 20px; }
    .kpi { padding: 16px 18px; display: grid; gap: 4px; }
    .kpi-label { font-size: 0.8rem; color: var(--muted); font-weight: 600; }
    .kpi-value { font-size: 1.9rem; line-height: 1.1; font-variant-numeric: tabular-nums; }
    .kpi small { font-size: 0.78rem; }
    .danger { color: var(--danger); }
    .charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; margin-bottom: 20px; }
    .chart-card { padding: 18px; }
    .chart-card h2 { font-size: 1rem; margin-bottom: 16px; }
    .attention { padding: 18px; }
    .attention h2 { font-size: 1rem; margin-bottom: 12px; }
    .attention ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .attention li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--border); flex-wrap: wrap; }
    .attention li:last-child { border-bottom: 0; }
    .attention a { color: var(--text); text-decoration: none; }
    .attention a:hover { color: var(--primary); }
  `,
})
export class Dashboard {
  private readonly api = inject(HelpdeskApi);
  private readonly store = inject(TicketStore);
  private readonly clock = inject(ClockService);

  readonly metrics = signal<Metrics | null>(null);

  readonly byCategory = computed<BarDatum[]>(() =>
    (this.metrics()?.byCategory ?? []).map((c) => ({ label: c.label, value: c.count })),
  );
  readonly byStatus = computed<DonutDatum[]>(() =>
    (this.metrics()?.byStatus ?? []).map((s) => ({ label: s.label, value: s.count, color: STATUS_COLORS[s.status] })),
  );
  readonly byAgent = computed<BarDatum[]>(() =>
    (this.metrics()?.byAgent ?? []).map((a) => ({ label: a.name, value: a.resolved, secondary: a.open })),
  );

  readonly urgent = computed(() => {
    const now = this.clock.now();
    return this.store
      .tickets()
      .filter((t) => t.status !== 'resolvido' && t.status !== 'fechado')
      .map((t) => ({ t, info: slaInfo(t, now) }))
      .filter((x) => x.info.state === 'breached' || x.info.state === 'warning')
      .sort((a, b) => a.info.remainingMs - b.info.remainingMs)
      .slice(0, 5)
      .map((x) => x.t);
  });

  constructor() {
    this.store.load();
    this.loadMetrics();
  }

  private loadMetrics(): void {
    this.api.metrics().subscribe((m) => this.metrics.set(m));
  }

  formatMinutes(min: number): string {
    if (min < 60) return `${min} min`;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h}h ${m}min` : `${h}h`;
  }
}

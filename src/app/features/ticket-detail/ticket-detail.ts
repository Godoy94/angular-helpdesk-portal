import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HelpdeskApi, apiErrorMessage } from '../../core/api.service';
import { ClockService } from '../../core/clock.service';
import {
  AGENTS,
  CATEGORY_LABELS,
  EntryKind,
  LEVEL_LABELS,
  PRIORITY_LABELS,
  SLA_HOURS,
  STATUSES,
  STATUS_LABELS,
  Ticket,
  TicketStatus,
  agentName,
} from '../../core/models';
import { slaInfo } from '../../core/sla';
import { TicketStore } from '../../core/ticket.store';
import { SlaBadge } from '../../shared/sla-badge';

export interface Macro {
  id: string;
  label: string;
  text: string;
}

export const MACROS: readonly Macro[] = [
  {
    id: 'recebido',
    label: 'Chamado recebido',
    text: 'Olá! Recebemos seu chamado e ele já está na fila de atendimento. Em breve um analista entrará em contato.',
  },
  {
    id: 'info',
    label: 'Solicitar informações',
    text: 'Olá! Para darmos continuidade, poderia nos enviar mais detalhes, como prints da tela e o horário em que o problema ocorreu?',
  },
  {
    id: 'senha',
    label: 'Senha redefinida',
    text: 'Olá! Sua senha foi redefinida. Uma senha temporária foi enviada ao seu e-mail corporativo; altere-a no primeiro acesso.',
  },
  {
    id: 'resolvido',
    label: 'Solução aplicada',
    text: 'Olá! Aplicamos a correção e o serviço foi normalizado. Caso o problema volte a ocorrer, responda este chamado.',
  },
];

type ReplyMode = 'agente' | 'nota_interna' | 'solicitante';

@Component({
  selector: 'app-ticket-detail',
  imports: [RouterLink, FormsModule, DatePipe, SlaBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/chamados" class="back">← Voltar para a fila</a>

    @if (loading()) {
      <p role="status">Carregando chamado…</p>
    } @else if (notFound()) {
      <section class="card not-found">
        <h1>Chamado não encontrado</h1>
        <p class="muted">Não localizamos o chamado <strong>{{ id() }}</strong>.</p>
        <a routerLink="/chamados" class="btn btn-primary">Ir para a fila</a>
      </section>
    } @else if (ticket(); as t) {
      <header class="page-header">
        <div>
          <p class="protocol">{{ t.protocol }}</p>
          <h1>{{ t.subject }}</h1>
          <p>Aberto por {{ t.requesterName }} em {{ t.createdAt | date: "dd/MM/yyyy 'às' HH:mm" }}</p>
        </div>
        <app-sla-badge [ticket]="t" />
      </header>

      <div class="grid">
        <section class="card conversation" aria-labelledby="conversa-titulo">
          <div class="conversation-header">
            <h2 id="conversa-titulo">Conversa</h2>
            <label class="toggle">
              <input type="checkbox" [ngModel]="showNotes()" (ngModelChange)="showNotes.set($event)" />
              Mostrar notas internas
            </label>
          </div>

          <ol class="timeline" aria-label="Histórico do chamado">
            @for (e of visibleTimeline(); track e.id) {
              <li [class]="'entry entry-' + e.kind">
                @if (e.kind === 'auditoria') {
                  <p class="audit"><span aria-hidden="true">⚙</span> {{ e.body }} <time [attr.datetime]="e.createdAt">{{ e.createdAt | date: 'dd/MM HH:mm' }}</time></p>
                } @else {
                  <div class="bubble">
                    <div class="meta">
                      <strong>{{ e.author }}</strong>
                      <span class="kind">{{ kindLabel(e.kind) }}</span>
                      <time [attr.datetime]="e.createdAt">{{ e.createdAt | date: 'dd/MM/yyyy HH:mm' }}</time>
                    </div>
                    <p>{{ e.body }}</p>
                  </div>
                }
              </li>
            }
          </ol>

          <form class="reply" (ngSubmit)="send()" aria-labelledby="responder-titulo">
            <h3 id="responder-titulo">Responder</h3>
            <fieldset class="modes">
              <legend class="sr-only">Tipo de resposta</legend>
              @for (m of modes; track m.value) {
                <label [class.active]="mode() === m.value">
                  <input type="radio" name="modo" [value]="m.value" [ngModel]="mode()" (ngModelChange)="mode.set($event)" />
                  {{ m.label }}
                </label>
              }
            </fieldset>

            <div class="macros" role="group" aria-label="Respostas rápidas">
              <span class="muted">Respostas rápidas:</span>
              @for (macro of macros; track macro.id) {
                <button type="button" class="chip" (click)="applyMacro(macro)">{{ macro.label }}</button>
              }
            </div>

            <label for="resposta" class="sr-only">Mensagem</label>
            <textarea
              id="resposta"
              rows="4"
              name="resposta"
              [placeholder]="mode() === 'nota_interna' ? 'Nota visível apenas para a equipe de TI…' : 'Escreva sua mensagem…'"
              [ngModel]="draft()"
              (ngModelChange)="draft.set($event)"
            ></textarea>
            @if (replyError(); as err) {<p class="error-text" role="alert">{{ err }}</p>}
            <div class="reply-actions">
              <span class="muted" role="status" aria-live="polite">{{ feedback() }}</span>
              <button type="submit" class="btn btn-primary" [disabled]="!draft().trim() || sending()">
                {{ mode() === 'nota_interna' ? 'Adicionar nota' : 'Enviar resposta' }}
              </button>
            </div>
          </form>
        </section>

        <aside class="card sidebar-meta" aria-labelledby="detalhes-titulo">
          <h2 id="detalhes-titulo">Detalhes</h2>
          <dl>
            <div>
              <dt><label for="d-status">Status</label></dt>
              <dd>
                <select id="d-status" [ngModel]="t.status" (ngModelChange)="changeStatus($event)">
                  @for (s of statuses; track s) {<option [value]="s">{{ statusLabels[s] }}</option>}
                </select>
              </dd>
            </div>
            <div>
              <dt><label for="d-agente">Agente responsável</label></dt>
              <dd>
                <select id="d-agente" [ngModel]="t.assigneeId ?? ''" (ngModelChange)="assign($event)">
                  <option value="">Não atribuído</option>
                  @for (a of agents; track a.id) {<option [value]="a.id">{{ a.name }} · {{ a.team }}</option>}
                </select>
              </dd>
            </div>
            <div><dt>Prioridade</dt><dd><span class="badge" [class]="'badge prio-' + t.priority">{{ priorityLabels[t.priority] }}</span></dd></div>
            <div><dt>Categoria</dt><dd>{{ categoryLabels[t.category] }}</dd></div>
            <div><dt>Impacto / Urgência</dt><dd>{{ levelLabels[t.impact] }} / {{ levelLabels[t.urgency] }}</dd></div>
            <div><dt>Solicitante</dt><dd>{{ t.requesterName }}<br /><a [href]="'mailto:' + t.requesterEmail">{{ t.requesterEmail }}</a></dd></div>
            <div><dt>Responsável atual</dt><dd>{{ agentName(t.assigneeId) }}</dd></div>
            <div><dt>Meta de SLA</dt><dd>{{ slaHours[t.priority] }}h · vence em {{ t.slaDueAt | date: 'dd/MM/yyyy HH:mm' }}</dd></div>
            <div>
              <dt>Consumo do SLA</dt>
              <dd>
                <div class="progress" role="progressbar" aria-label="Consumo do SLA" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="slaPct()">
                  <span [style.width.%]="slaPct()" [class.over]="slaPct() >= 100"></span>
                </div>
                <small class="muted">{{ sla().label }}</small>
              </dd>
            </div>
            <div><dt>Primeira resposta</dt><dd>{{ t.firstResponseAt ? (t.firstResponseAt | date: 'dd/MM/yyyy HH:mm') : 'Pendente' }}</dd></div>
            @if (t.csat !== null) {
              <div><dt>Satisfação (CSAT)</dt><dd>{{ t.csat }} / 5</dd></div>
            }
            <div>
              <dt>Tags</dt>
              <dd class="tags">
                @for (tag of t.tags; track tag) {<span class="badge">#{{ tag }}</span>} @empty {<span class="muted">Sem tags</span>}
              </dd>
            </div>
          </dl>
          @if (actionError(); as err) {<p class="error-text" role="alert">{{ err }}</p>}
        </aside>
      </div>
    }
  `,
  styles: `
    .back { display: inline-block; margin-bottom: 12px; text-decoration: none; font-weight: 600; }
    .protocol { font-weight: 700; color: var(--primary) !important; margin: 0; }
    .grid { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 20px; align-items: start; }
    .conversation { padding: 20px; }
    .conversation-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
    .toggle { display: inline-flex; align-items: center; gap: 8px; font-weight: 500; cursor: pointer; }
    .toggle input { width: auto; }
    .timeline { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .bubble { border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; background: var(--surface-2); max-width: 88%; }
    .bubble p { margin: 6px 0 0; white-space: pre-wrap; }
    .entry-agente .bubble { margin-left: auto; background: var(--primary-soft); border-color: transparent; }
    .entry-nota_interna .bubble { background: var(--note-bg); border: 1px dashed var(--note-border); max-width: 100%; }
    .meta { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; font-size: 0.84rem; }
    .meta time { color: var(--muted); margin-left: auto; }
    .kind { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); }
    .entry-nota_interna .kind { color: var(--warn); }
    .audit { margin: 0; text-align: center; color: var(--muted); font-size: 0.82rem; }
    .audit time { margin-left: 6px; }
    .reply { margin-top: 20px; padding-top: 18px; border-top: 1px solid var(--border); display: grid; gap: 10px; }
    .modes { border: 0; padding: 0; margin: 0; display: flex; gap: 6px; flex-wrap: wrap; }
    .modes label { border: 1px solid var(--border); border-radius: 999px; padding: 4px 12px; cursor: pointer; font-weight: 500; }
    .modes label.active { background: var(--primary-soft); border-color: var(--primary); color: var(--primary); }
    .modes input { position: absolute; opacity: 0; width: 1px; height: 1px; }
    .modes label:has(input:focus-visible) { outline: 3px solid var(--primary); outline-offset: 2px; }
    .macros { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; font-size: 0.84rem; }
    .chip { border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: 999px; padding: 3px 10px; font: inherit; font-size: 0.8rem; cursor: pointer; }
    .chip:hover { border-color: var(--primary); color: var(--primary); }
    .reply-actions { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .sidebar-meta { padding: 20px; }
    dl { margin: 14px 0 0; display: grid; gap: 14px; }
    dt { font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); font-weight: 600; }
    dd { margin: 4px 0 0; }
    .tags { display: flex; gap: 6px; flex-wrap: wrap; }
    .progress { height: 8px; background: var(--surface-2); border-radius: 999px; overflow: hidden; margin-bottom: 4px; }
    .progress span { display: block; height: 100%; background: var(--primary); }
    .progress span.over { background: var(--danger); }
    .not-found { padding: 32px; text-align: center; display: grid; gap: 12px; justify-items: center; }
    @media (max-width: 980px) { .grid { grid-template-columns: 1fr; } .sidebar-meta { order: -1; } }
  `,
})
export class TicketDetail {
  /** Parâmetro de rota (id ou protocolo) via withComponentInputBinding. */
  readonly id = input.required<string>();

  private readonly api = inject(HelpdeskApi);
  private readonly store = inject(TicketStore);
  private readonly clock = inject(ClockService);

  readonly ticket = signal<Ticket | null>(null);
  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly showNotes = signal(true);
  readonly mode = signal<ReplyMode>('agente');
  readonly draft = signal('');
  readonly sending = signal(false);
  readonly replyError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly feedback = signal('');

  readonly statuses = STATUSES;
  readonly agents = AGENTS;
  readonly macros = MACROS;
  readonly statusLabels = STATUS_LABELS;
  readonly priorityLabels = PRIORITY_LABELS;
  readonly categoryLabels = CATEGORY_LABELS;
  readonly levelLabels = LEVEL_LABELS;
  readonly slaHours = SLA_HOURS;
  readonly agentName = agentName;
  readonly modes: { value: ReplyMode; label: string }[] = [
    { value: 'agente', label: 'Resposta do agente' },
    { value: 'nota_interna', label: 'Nota interna' },
    { value: 'solicitante', label: 'Mensagem do solicitante' },
  ];

  readonly visibleTimeline = computed(() => {
    const t = this.ticket();
    if (!t) return [];
    return this.showNotes() ? t.timeline : t.timeline.filter((e) => e.kind !== 'nota_interna');
  });

  readonly sla = computed(() => {
    const t = this.ticket();
    return t ? slaInfo(t, this.clock.now()) : { state: 'ok' as const, remainingMs: 0, consumedPct: 0, label: '' };
  });
  readonly slaPct = computed(() => Math.max(0, Math.min(100, this.sla().consumedPct)));

  constructor() {
    effect(() => {
      const id = this.id();
      this.loadTicket(id);
    });
  }

  private loadTicket(id: string): void {
    this.loading.set(true);
    this.notFound.set(false);
    this.api.getTicket(id).subscribe({
      next: (ticket) => {
        this.ticket.set(ticket);
        this.store.upsert(ticket);
        this.loading.set(false);
      },
      error: () => {
        this.ticket.set(null);
        this.notFound.set(true);
        this.loading.set(false);
      },
    });
  }

  kindLabel(kind: EntryKind): string {
    switch (kind) {
      case 'agente':
        return 'Agente';
      case 'nota_interna':
        return 'Nota interna';
      case 'solicitante':
        return 'Solicitante';
      default:
        return 'Sistema';
    }
  }

  applyMacro(macro: Macro): void {
    const current = this.draft().trim();
    this.draft.set(current ? `${current}\n\n${macro.text}` : macro.text);
  }

  send(): void {
    const t = this.ticket();
    const body = this.draft().trim();
    if (!t || !body) return;
    this.sending.set(true);
    this.replyError.set(null);
    this.api.reply(t.id, { kind: this.mode(), body }).subscribe({
      next: (updated) => {
        this.ticket.set(updated);
        this.store.upsert(updated);
        this.draft.set('');
        this.sending.set(false);
        this.feedback.set(this.mode() === 'nota_interna' ? 'Nota interna adicionada.' : 'Mensagem enviada.');
      },
      error: (err: unknown) => {
        this.replyError.set(apiErrorMessage(err));
        this.sending.set(false);
      },
    });
  }

  changeStatus(status: TicketStatus): void {
    const t = this.ticket();
    if (!t || t.status === status) return;
    this.actionError.set(null);
    this.api.changeStatus(t.id, status).subscribe({
      next: (updated) => {
        this.ticket.set(updated);
        this.store.upsert(updated);
      },
      error: (err: unknown) => this.actionError.set(apiErrorMessage(err)),
    });
  }

  assign(assigneeId: string): void {
    const t = this.ticket();
    if (!t) return;
    this.actionError.set(null);
    this.api.assign(t.id, { assigneeId: assigneeId || null }).subscribe({
      next: (updated) => {
        this.ticket.set(updated);
        this.store.upsert(updated);
      },
      error: (err: unknown) => this.actionError.set(apiErrorMessage(err)),
    });
  }
}

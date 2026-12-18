import { InjectionToken, inject } from '@angular/core';
import {
  AGENTS,
  CATEGORIES,
  Category,
  EntryKind,
  KbArticle,

  STATUSES,
  Ticket,
  TicketInput,
  TicketStatus,
  agentName,
  isClosed,
} from './models';
import { KB_ARTICLES, seedTickets } from './seed';
import { priorityFromMatrix, slaDeadline, slaInfo } from './sla';
import { APP_STORAGE, readJson, writeJson } from './storage';
import { isCorporateEmail, nextProtocol } from './validators';
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from './models';

export const TICKETS_KEY = 'atendedesk:tickets:v1';
export const KB_KEY = 'atendedesk:kb:v1';
export const VOTES_KEY = 'atendedesk:kb-votes:v1';

export type Vote = 'sim' | 'nao';

export interface ReplyPayload {
  kind: Exclude<EntryKind, 'auditoria'>;
  body: string;
  author?: string;
}

export interface StatusPayload {
  status: TicketStatus;
  author?: string;
}

export interface AssignPayload {
  assigneeId: string | null;
  author?: string;
}

export interface Metrics {
  open: number;
  slaCompliance: number;
  avgFirstResponseMin: number;
  csat: number | null;
  critical: number;
  breached: number;
  total: number;
  byCategory: { category: Category; label: string; count: number }[];
  byStatus: { status: TicketStatus; label: string; count: number }[];
  byAgent: { agentId: string; name: string; resolved: number; open: number }[];
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface ApiResult {
  status: number;
  body: unknown;
}

let sequence = 0;
function uid(prefix: string): string {
  sequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${sequence}`;
}

/** Backend simulado: mantém chamados, artigos e votos em localStorage. */
export class MockBackend {
  private readonly storage = inject(APP_STORAGE);

  tickets(): Ticket[] {
    const stored = readJson<Ticket[]>(this.storage, TICKETS_KEY);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    const seeded = seedTickets();
    writeJson(this.storage, TICKETS_KEY, seeded);
    return seeded;
  }

  private saveTickets(tickets: Ticket[]): void {
    writeJson(this.storage, TICKETS_KEY, tickets);
  }

  articles(): KbArticle[] {
    const stored = readJson<KbArticle[]>(this.storage, KB_KEY);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    const seeded = structuredClone(KB_ARTICLES);
    writeJson(this.storage, KB_KEY, seeded);
    return seeded;
  }

  votes(): Record<string, Vote> {
    return readJson<Record<string, Vote>>(this.storage, VOTES_KEY) ?? {};
  }

  reset(): Ticket[] {
    this.storage.removeItem(TICKETS_KEY);
    this.storage.removeItem(KB_KEY);
    this.storage.removeItem(VOTES_KEY);
    return this.tickets();
  }

  handle(method: string, path: string, body: unknown): ApiResult {
    const parts = path.replace(/^\/api\/?/, '').split('/').filter(Boolean);
    const [resource, id, action] = parts;
    const m = method.toUpperCase();

    if (resource === 'tickets') {
      if (!id && m === 'GET') return { status: 200, body: this.tickets() };
      if (!id && m === 'POST') return { status: 201, body: this.createTicket(body as TicketInput) };
      if (id && !action && m === 'GET') return { status: 200, body: this.findTicket(id) };
      if (id && action === 'reply' && m === 'POST') return { status: 200, body: this.reply(id, body as ReplyPayload) };
      if (id && action === 'status' && m === 'PATCH') return { status: 200, body: this.changeStatus(id, body as StatusPayload) };
      if (id && action === 'assign' && m === 'PATCH') return { status: 200, body: this.assign(id, body as AssignPayload) };
    }
    if (resource === 'kb') {
      if (!id && m === 'GET') return { status: 200, body: this.articles() };
      if (id === 'votes' && m === 'GET') return { status: 200, body: this.votes() };
      if (id && !action && m === 'GET') return { status: 200, body: this.viewArticle(id) };
      if (id && action === 'vote' && m === 'POST') {
        return { status: 200, body: this.vote(id, (body as { vote: Vote }).vote) };
      }
    }
    if (resource === 'metrics' && m === 'GET') return { status: 200, body: this.metrics() };
    if (resource === 'reset' && m === 'POST') return { status: 200, body: this.reset() };

    throw new ApiError(404, 'Recurso não encontrado.');
  }

  private findTicket(idOrProtocol: string): Ticket {
    const key = decodeURIComponent(idOrProtocol).toUpperCase();
    const ticket = this.tickets().find((t) => t.id.toUpperCase() === key || t.protocol === key);
    if (!ticket) throw new ApiError(404, 'Chamado não encontrado.');
    return ticket;
  }

  private updateTicket(id: string, updater: (ticket: Ticket, now: string) => Ticket): Ticket {
    const tickets = this.tickets();
    const target = this.findTicket(id);
    const now = new Date().toISOString();
    const updated = { ...updater(structuredClone(target), now), updatedAt: now };
    this.saveTickets(tickets.map((t) => (t.id === target.id ? updated : t)));
    return updated;
  }

  createTicket(input: TicketInput): Ticket {
    if (!input || !input.subject?.trim() || !input.description?.trim()) {
      throw new ApiError(400, 'Assunto e descrição são obrigatórios.');
    }
    if (!isCorporateEmail(input.requesterEmail ?? '')) {
      throw new ApiError(400, 'Informe um e-mail corporativo válido.');
    }
    const tickets = this.tickets();
    const now = new Date();
    const priority = priorityFromMatrix(input.impact, input.urgency);
    const protocol = nextProtocol(
      tickets.map((t) => t.protocol),
      now.getFullYear(),
    );
    const ticket: Ticket = {
      id: uid('t'),
      protocol,
      subject: input.subject.trim(),
      description: input.description.trim(),
      status: 'aberto',
      priority,
      category: input.category,
      impact: input.impact,
      urgency: input.urgency,
      requesterName: input.requesterName.trim(),
      requesterEmail: input.requesterEmail.trim().toLowerCase(),
      assigneeId: null,
      tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      slaDueAt: slaDeadline(now, priority).toISOString(),
      firstResponseAt: null,
      resolvedAt: null,
      csat: null,
      timeline: [
        {
          id: uid('e'),
          kind: 'solicitante',
          author: input.requesterName.trim(),
          body: input.description.trim(),
          createdAt: now.toISOString(),
        },
        {
          id: uid('e'),
          kind: 'auditoria',
          author: 'Sistema',
          body: `Chamado criado com prioridade ${PRIORITY_LABELS[priority]} (calculada pela matriz impacto x urgência).`,
          createdAt: now.toISOString(),
        },
      ],
    };
    this.saveTickets([ticket, ...tickets]);
    return ticket;
  }

  reply(id: string, payload: ReplyPayload): Ticket {
    const body = payload?.body?.trim();
    if (!body) throw new ApiError(400, 'A mensagem não pode estar vazia.');
    const kinds: EntryKind[] = ['solicitante', 'agente', 'nota_interna'];
    if (!kinds.includes(payload.kind)) throw new ApiError(400, 'Tipo de mensagem inválido.');
    return this.updateTicket(id, (ticket, now) => {
      const author =
        payload.author?.trim() ||
        (payload.kind === 'solicitante' ? ticket.requesterName : agentName(ticket.assigneeId) === 'Não atribuído' ? 'Equipe de Suporte' : agentName(ticket.assigneeId));
      ticket.timeline.push({ id: uid('e'), kind: payload.kind, author, body, createdAt: now });
      if (payload.kind === 'agente' && !ticket.firstResponseAt) ticket.firstResponseAt = now;
      if (payload.kind === 'agente' && ticket.status === 'aberto') {
        ticket.status = 'em_andamento';
        ticket.timeline.push({
          id: uid('e'),
          kind: 'auditoria',
          author: 'Sistema',
          body: 'Status alterado automaticamente de Aberto para Em Andamento após a primeira resposta do agente.',
          createdAt: now,
        });
      }
      return ticket;
    });
  }

  changeStatus(id: string, payload: StatusPayload): Ticket {
    if (!STATUSES.includes(payload?.status)) throw new ApiError(400, 'Status inválido.');
    return this.updateTicket(id, (ticket, now) => {
      if (ticket.status === payload.status) return ticket;
      const previous = ticket.status;
      ticket.status = payload.status;
      if (isClosed(payload.status) && !ticket.resolvedAt) ticket.resolvedAt = now;
      if (!isClosed(payload.status) && isClosed(previous)) ticket.resolvedAt = null;
      ticket.timeline.push({
        id: uid('e'),
        kind: 'auditoria',
        author: payload.author?.trim() || 'Sistema',
        body: `Status alterado de ${STATUS_LABELS[previous]} para ${STATUS_LABELS[payload.status]}.`,
        createdAt: now,
      });
      return ticket;
    });
  }

  assign(id: string, payload: AssignPayload): Ticket {
    const assigneeId = payload?.assigneeId || null;
    if (assigneeId && !AGENTS.some((a) => a.id === assigneeId)) throw new ApiError(400, 'Agente inválido.');
    return this.updateTicket(id, (ticket, now) => {
      if (ticket.assigneeId === assigneeId) return ticket;
      const previous = agentName(ticket.assigneeId);
      ticket.assigneeId = assigneeId;
      ticket.timeline.push({
        id: uid('e'),
        kind: 'auditoria',
        author: payload.author?.trim() || 'Sistema',
        body: `Responsável alterado de ${previous} para ${agentName(assigneeId)}.`,
        createdAt: now,
      });
      return ticket;
    });
  }

  private findArticle(idOrSlug: string): KbArticle {
    const article = this.articles().find((a) => a.id === idOrSlug || a.slug === idOrSlug);
    if (!article) throw new ApiError(404, 'Artigo não encontrado.');
    return article;
  }

  viewArticle(idOrSlug: string): KbArticle & { vote: Vote | null } {
    const articles = this.articles();
    const article = this.findArticle(idOrSlug);
    const updated = { ...article, views: article.views + 1 };
    writeJson(this.storage, KB_KEY, articles.map((a) => (a.id === article.id ? updated : a)));
    return { ...updated, vote: this.votes()[article.id] ?? null };
  }

  vote(idOrSlug: string, vote: Vote): KbArticle & { vote: Vote } {
    if (vote !== 'sim' && vote !== 'nao') throw new ApiError(400, 'Voto inválido.');
    const articles = this.articles();
    const article = this.findArticle(idOrSlug);
    const votes = this.votes();
    const previous = votes[article.id];
    const updated = { ...article };
    if (previous === vote) return { ...updated, vote };
    if (previous === 'sim') updated.helpful -= 1;
    if (previous === 'nao') updated.notHelpful -= 1;
    if (vote === 'sim') updated.helpful += 1;
    else updated.notHelpful += 1;
    votes[article.id] = vote;
    writeJson(this.storage, KB_KEY, articles.map((a) => (a.id === article.id ? updated : a)));
    writeJson(this.storage, VOTES_KEY, votes);
    return { ...updated, vote };
  }

  metrics(now = Date.now()): Metrics {
    const tickets = this.tickets();
    const openTickets = tickets.filter((t) => !isClosed(t.status));
    const closed = tickets.filter((t) => isClosed(t.status));
    const metClosed = closed.filter((t) => slaInfo(t, now).state === 'met');
    const breachedOpen = openTickets.filter((t) => slaInfo(t, now).state === 'breached');
    const denominator = closed.length + breachedOpen.length;
    const slaCompliance = denominator === 0 ? 100 : Math.round((metClosed.length / denominator) * 100);

    const responded = tickets.filter((t) => t.firstResponseAt);
    const avgFirstResponseMin =
      responded.length === 0
        ? 0
        : Math.round(
            responded.reduce(
              (acc, t) => acc + (new Date(t.firstResponseAt as string).getTime() - new Date(t.createdAt).getTime()) / 60_000,
              0,
            ) / responded.length,
          );
    const rated = tickets.filter((t) => t.csat !== null);
    const csat = rated.length === 0 ? null : Math.round((rated.reduce((acc, t) => acc + (t.csat ?? 0), 0) / rated.length) * 10) / 10;

    return {
      open: openTickets.length,
      slaCompliance,
      avgFirstResponseMin,
      csat,
      critical: openTickets.filter((t) => t.priority === 'critica').length,
      breached: breachedOpen.length,
      total: tickets.length,
      byCategory: CATEGORIES.map((category) => ({
        category,
        label: CATEGORY_LABELS[category],
        count: tickets.filter((t) => t.category === category).length,
      })),
      byStatus: STATUSES.map((status) => ({
        status,
        label: STATUS_LABELS[status],
        count: tickets.filter((t) => t.status === status).length,
      })),
      byAgent: AGENTS.map((agent) => ({
        agentId: agent.id,
        name: agent.name,
        resolved: tickets.filter((t) => t.assigneeId === agent.id && isClosed(t.status)).length,
        open: tickets.filter((t) => t.assigneeId === agent.id && !isClosed(t.status)).length,
      })),
    };
  }
}

export const MOCK_BACKEND = new InjectionToken<MockBackend>('MOCK_BACKEND', {
  providedIn: 'root',
  factory: () => new MockBackend(),
});

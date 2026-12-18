import { ParamMap, Params } from '@angular/router';
import {
  CATEGORIES,
  Category,
  EMPTY_FILTERS,
  PRIORITIES,
  Priority,
  SORT_KEYS,
  STATUSES,
  SortKey,
  Ticket,
  TicketFilters,
  TicketStatus,
} from './models';
import { slaInfo } from './sla';

function pick<T extends string>(value: string | null, allowed: readonly T[]): T | '' {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : '';
}

export function filtersFromParams(params: ParamMap): TicketFilters {
  return {
    status: pick<TicketStatus>(params.get('status'), STATUSES),
    priority: pick<Priority>(params.get('prioridade'), PRIORITIES),
    category: pick<Category>(params.get('categoria'), CATEGORIES),
    assignee: params.get('responsavel') ?? '',
    q: params.get('q') ?? '',
    sort: pick<SortKey>(params.get('ordenar'), SORT_KEYS) || EMPTY_FILTERS.sort,
  };
}

/** Serializa filtros para queryParams, omitindo valores padrão (URL limpa). */
export function filtersToParams(filters: TicketFilters): Params {
  const params: Params = {};
  if (filters.status) params['status'] = filters.status;
  if (filters.priority) params['prioridade'] = filters.priority;
  if (filters.category) params['categoria'] = filters.category;
  if (filters.assignee) params['responsavel'] = filters.assignee;
  if (filters.q.trim()) params['q'] = filters.q.trim();
  if (filters.sort !== EMPTY_FILTERS.sort) params['ordenar'] = filters.sort;
  return params;
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function matchesFilters(ticket: Ticket, f: TicketFilters): boolean {
  if (f.status && ticket.status !== f.status) return false;
  if (f.priority && ticket.priority !== f.priority) return false;
  if (f.category && ticket.category !== f.category) return false;
  if (f.assignee === 'none' && ticket.assigneeId !== null) return false;
  if (f.assignee && f.assignee !== 'none' && ticket.assigneeId !== f.assignee) return false;
  const q = normalizeText(f.q);
  if (q) {
    const haystack = normalizeText(
      [ticket.protocol, ticket.subject, ticket.description, ticket.requesterName, ...ticket.tags].join(' '),
    );
    if (!haystack.includes(q)) return false;
  }
  return true;
}

const PRIORITY_ORDER: Record<Priority, number> = { critica: 0, alta: 1, media: 2, baixa: 3 };

export function sortTickets(tickets: Ticket[], sort: SortKey, now: number): Ticket[] {
  const list = [...tickets];
  switch (sort) {
    case 'sla':
      return list.sort((a, b) => slaInfo(a, now).remainingMs - slaInfo(b, now).remainingMs);
    case 'prioridade':
      return list.sort(
        (a, b) =>
          PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    case 'recentes':
    default:
      return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
}

export function applyFilters(tickets: Ticket[], f: TicketFilters, now: number): Ticket[] {
  return sortTickets(
    tickets.filter((t) => matchesFilters(t, f)),
    f.sort,
    now,
  );
}

export function countActiveFilters(f: TicketFilters): number {
  return [f.status, f.priority, f.category, f.assignee, f.q.trim()].filter(Boolean).length;
}

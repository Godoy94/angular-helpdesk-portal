import { Priority, SLA_HOURS, Ticket, isClosed } from './models';

const HOUR = 3_600_000;
const MINUTE = 60_000;

/** Matriz Impacto x Urgência (padrão ITIL simplificado). */
const MATRIX: Record<string, Priority> = {
  'alto|alto': 'critica',
  'alto|medio': 'alta',
  'alto|baixo': 'media',
  'medio|alto': 'alta',
  'medio|medio': 'media',
  'medio|baixo': 'baixa',
  'baixo|alto': 'media',
  'baixo|medio': 'baixa',
  'baixo|baixo': 'baixa',
};

export function priorityFromMatrix(impact: string, urgency: string): Priority {
  return MATRIX[`${impact}|${urgency}`] ?? 'media';
}

export function slaDeadline(createdAt: Date | string | number, priority: Priority): Date {
  return new Date(new Date(createdAt).getTime() + SLA_HOURS[priority] * HOUR);
}

export type SlaState = 'ok' | 'warning' | 'breached' | 'met' | 'missed';

export interface SlaInfo {
  state: SlaState;
  /** Milissegundos restantes (negativo quando estourado). */
  remainingMs: number;
  /** Percentual do prazo já consumido (0 a 100+). */
  consumedPct: number;
  label: string;
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(Math.abs(ms) / MINUTE));
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const minutes = total % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
  return `${minutes}m`;
}

/** Momento em que o relógio de SLA parou (resolução) ou o instante atual. */
export function slaReferenceTime(ticket: Ticket, now: number): number {
  if (isClosed(ticket.status)) {
    const stop = ticket.resolvedAt ?? ticket.updatedAt;
    return new Date(stop).getTime();
  }
  return now;
}

export function slaInfo(ticket: Ticket, now: number): SlaInfo {
  const created = new Date(ticket.createdAt).getTime();
  const due = new Date(ticket.slaDueAt).getTime();
  const ref = slaReferenceTime(ticket, now);
  const remainingMs = due - ref;
  const total = Math.max(1, due - created);
  const consumedPct = Math.round(((ref - created) / total) * 100);

  if (isClosed(ticket.status)) {
    return remainingMs >= 0
      ? { state: 'met', remainingMs, consumedPct, label: 'SLA cumprido' }
      : { state: 'missed', remainingMs, consumedPct, label: `Resolvido ${formatDuration(remainingMs)} após o SLA` };
  }
  if (remainingMs < 0) {
    return { state: 'breached', remainingMs, consumedPct, label: `SLA estourado há ${formatDuration(remainingMs)}` };
  }
  const state: SlaState = consumedPct >= 75 ? 'warning' : 'ok';
  return { state, remainingMs, consumedPct, label: `Restam ${formatDuration(remainingMs)}` };
}

export function isSlaBreached(ticket: Ticket, now: number): boolean {
  const state = slaInfo(ticket, now).state;
  return state === 'breached' || state === 'missed';
}

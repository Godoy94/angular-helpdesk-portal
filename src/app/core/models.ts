export type TicketStatus = 'aberto' | 'em_andamento' | 'aguardando_cliente' | 'resolvido' | 'fechado';
export type Priority = 'critica' | 'alta' | 'media' | 'baixa';
export type Category = 'infraestrutura' | 'acessos' | 'sistemas' | 'hardware' | 'financeiro';
export type Level = 'baixo' | 'medio' | 'alto';
export type EntryKind = 'solicitante' | 'agente' | 'nota_interna' | 'auditoria';
export type SortKey = 'recentes' | 'sla' | 'prioridade';

export const STATUSES: readonly TicketStatus[] = ['aberto', 'em_andamento', 'aguardando_cliente', 'resolvido', 'fechado'];
export const PRIORITIES: readonly Priority[] = ['critica', 'alta', 'media', 'baixa'];
export const CATEGORIES: readonly Category[] = ['infraestrutura', 'acessos', 'sistemas', 'hardware', 'financeiro'];
export const LEVELS: readonly Level[] = ['baixo', 'medio', 'alto'];
export const SORT_KEYS: readonly SortKey[] = ['recentes', 'sla', 'prioridade'];

export const STATUS_LABELS: Record<TicketStatus, string> = {
  aberto: 'Aberto',
  em_andamento: 'Em Andamento',
  aguardando_cliente: 'Aguardando Cliente',
  resolvido: 'Resolvido',
  fechado: 'Fechado',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  critica: 'Crítica',
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
};

export const CATEGORY_LABELS: Record<Category, string> = {
  infraestrutura: 'Infraestrutura',
  acessos: 'Acessos & Senhas',
  sistemas: 'Sistemas/ERP',
  hardware: 'Hardware',
  financeiro: 'Financeiro',
};

export const LEVEL_LABELS: Record<Level, string> = {
  baixo: 'Baixo',
  medio: 'Médio',
  alto: 'Alto',
};

export const SORT_LABELS: Record<SortKey, string> = {
  recentes: 'Mais recentes',
  sla: 'SLA mais crítico',
  prioridade: 'Prioridade',
};

/** Prazo de SLA (em horas) por prioridade. */
export const SLA_HOURS: Record<Priority, number> = {
  critica: 2,
  alta: 4,
  media: 8,
  baixa: 24,
};

export interface Agent {
  id: string;
  name: string;
  team: string;
}

export interface TimelineEntry {
  id: string;
  kind: EntryKind;
  author: string;
  body: string;
  createdAt: string;
}

export interface Ticket {
  id: string;
  protocol: string;
  subject: string;
  description: string;
  status: TicketStatus;
  priority: Priority;
  category: Category;
  impact: Level;
  urgency: Level;
  requesterName: string;
  requesterEmail: string;
  assigneeId: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  /** Prazo limite de resolução (ISO). */
  slaDueAt: string;
  firstResponseAt: string | null;
  resolvedAt: string | null;
  /** Nota de satisfação de 1 a 5. */
  csat: number | null;
  timeline: TimelineEntry[];
}

export interface TicketInput {
  subject: string;
  description: string;
  category: Category;
  impact: Level;
  urgency: Level;
  requesterName: string;
  requesterEmail: string;
  tags: string[];
}

export interface KbArticle {
  id: string;
  slug: string;
  title: string;
  category: Category;
  summary: string;
  keywords: string[];
  steps: string[];
  views: number;
  helpful: number;
  notHelpful: number;
}

export interface TicketFilters {
  status: TicketStatus | '';
  priority: Priority | '';
  category: Category | '';
  assignee: string;
  q: string;
  sort: SortKey;
}

export const EMPTY_FILTERS: TicketFilters = {
  status: '',
  priority: '',
  category: '',
  assignee: '',
  q: '',
  sort: 'recentes',
};

export const AGENTS: readonly Agent[] = [
  { id: 'ag-ana', name: 'Ana Ribeiro', team: 'N1 · Suporte' },
  { id: 'ag-bruno', name: 'Bruno Carvalho', team: 'N2 · Infraestrutura' },
  { id: 'ag-carla', name: 'Carla Mendes', team: 'N2 · Sistemas' },
  { id: 'ag-diego', name: 'Diego Souza', team: 'N1 · Acessos' },
];

export function agentName(id: string | null): string {
  if (!id) return 'Não atribuído';
  return AGENTS.find((a) => a.id === id)?.name ?? 'Não atribuído';
}

export function isClosed(status: TicketStatus): boolean {
  return status === 'resolvido' || status === 'fechado';
}

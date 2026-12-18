import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { convertToParamMap } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { HelpdeskApi } from './api.service';
import { applyFilters, countActiveFilters, filtersFromParams, filtersToParams, normalizeText } from './filters';
import { helpfulRate, searchArticles, suggestArticles } from './kb';
import { EMPTY_FILTERS, Ticket } from './models';
import { MOCK_BACKEND, Metrics } from './mock-backend';
import { API_LATENCY_MS, mockApiInterceptor } from './mock-api.interceptor';
import { KB_ARTICLES, seedTickets } from './seed';
import { formatDuration, priorityFromMatrix, slaDeadline, slaInfo } from './sla';
import { APP_STORAGE, MemoryStorage } from './storage';
import { ThemeService, THEME_KEY } from './theme.service';
import { TicketStore } from './ticket.store';
import {
  corporateEmailValidator,
  isCorporateEmail,
  nextProtocol,
  notBlankValidator,
  tagValidator,
  trimmedMinLength,
} from './validators';
import { FormControl } from '@angular/forms';

const NOW = new Date('2026-12-18T12:00:00Z').getTime();
const HOUR = 3_600_000;

function ticket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 't-1',
    protocol: 'ATD-2026-0001',
    subject: 'VPN fora do ar',
    description: 'Não conecta',
    status: 'aberto',
    priority: 'alta',
    category: 'infraestrutura',
    impact: 'alto',
    urgency: 'medio',
    requesterName: 'Marina Lopes',
    requesterEmail: 'marina@empresa.com.br',
    assigneeId: 'ag-bruno',
    tags: ['vpn'],
    createdAt: new Date(NOW - 1 * HOUR).toISOString(),
    updatedAt: new Date(NOW - 1 * HOUR).toISOString(),
    slaDueAt: new Date(NOW + 3 * HOUR).toISOString(),
    firstResponseAt: null,
    resolvedAt: null,
    csat: null,
    timeline: [],
    ...overrides,
  };
}

describe('SLA e matriz de prioridade', () => {
  it('calcula prioridade Crítica para impacto alto e urgência alta', () => {
    expect(priorityFromMatrix('alto', 'alto')).toBe('critica');
  });

  it('calcula prioridade Alta para combinações alto/médio', () => {
    expect(priorityFromMatrix('alto', 'medio')).toBe('alta');
    expect(priorityFromMatrix('medio', 'alto')).toBe('alta');
  });

  it('calcula prioridade Média', () => {
    expect(priorityFromMatrix('medio', 'medio')).toBe('media');
    expect(priorityFromMatrix('alto', 'baixo')).toBe('media');
    expect(priorityFromMatrix('baixo', 'alto')).toBe('media');
  });

  it('calcula prioridade Baixa', () => {
    expect(priorityFromMatrix('baixo', 'baixo')).toBe('baixa');
    expect(priorityFromMatrix('baixo', 'medio')).toBe('baixa');
    expect(priorityFromMatrix('medio', 'baixo')).toBe('baixa');
  });

  it('usa Média como fallback para valores desconhecidos', () => {
    expect(priorityFromMatrix('x', 'y')).toBe('media');
  });

  it('define prazos de SLA por prioridade (2h, 4h, 8h, 24h)', () => {
    const base = new Date(NOW);
    expect(slaDeadline(base, 'critica').getTime() - NOW).toBe(2 * HOUR);
    expect(slaDeadline(base, 'alta').getTime() - NOW).toBe(4 * HOUR);
    expect(slaDeadline(base, 'media').getTime() - NOW).toBe(8 * HOUR);
    expect(slaDeadline(base, 'baixa').getTime() - NOW).toBe(24 * HOUR);
  });

  it('formata durações em minutos, horas e dias', () => {
    expect(formatDuration(24 * 60_000)).toBe('24m');
    expect(formatDuration(84 * 60_000)).toBe('1h 24m');
    expect(formatDuration(60 * 60_000)).toBe('1h');
    expect(formatDuration(26 * HOUR)).toBe('1d 2h');
  });

  it('mostra tempo restante quando o SLA está dentro do prazo', () => {
    const info = slaInfo(ticket(), NOW);
    expect(info.state).toBe('ok');
    expect(info.label).toBe('Restam 3h');
  });

  it('marca como atenção quando 75% do prazo foi consumido', () => {
    const info = slaInfo(ticket({ createdAt: new Date(NOW - 3.5 * HOUR).toISOString(), slaDueAt: new Date(NOW + 0.5 * HOUR).toISOString() }), NOW);
    expect(info.state).toBe('warning');
    expect(info.consumedPct).toBe(88);
  });

  it('mostra SLA estourado com o tempo excedido', () => {
    const info = slaInfo(ticket({ slaDueAt: new Date(NOW - 40 * 60_000).toISOString() }), NOW);
    expect(info.state).toBe('breached');
    expect(info.label).toBe('SLA estourado há 40m');
    expect(info.remainingMs).toBeLessThan(0);
  });

  it('congela o relógio de SLA em chamados resolvidos dentro do prazo', () => {
    const t = ticket({ status: 'resolvido', resolvedAt: new Date(NOW - 10 * 60_000).toISOString() });
    expect(slaInfo(t, NOW + 100 * HOUR).state).toBe('met');
    expect(slaInfo(t, NOW + 100 * HOUR).label).toBe('SLA cumprido');
  });

  it('identifica chamados resolvidos após o SLA', () => {
    const t = ticket({ status: 'fechado', slaDueAt: new Date(NOW - 2 * HOUR).toISOString(), resolvedAt: new Date(NOW - 1 * HOUR).toISOString() });
    const info = slaInfo(t, NOW);
    expect(info.state).toBe('missed');
    expect(info.label).toContain('após o SLA');
  });
});

describe('Filtros e ordenação', () => {
  it('lê filtros válidos dos queryParams', () => {
    const f = filtersFromParams(
      convertToParamMap({ status: 'aberto', prioridade: 'critica', categoria: 'hardware', responsavel: 'ag-ana', q: 'VPN', ordenar: 'sla' }),
    );
    expect(f).toEqual({ status: 'aberto', priority: 'critica', category: 'hardware', assignee: 'ag-ana', q: 'VPN', sort: 'sla' });
  });

  it('ignora valores inválidos dos queryParams', () => {
    const f = filtersFromParams(convertToParamMap({ status: 'xxx', prioridade: 'urgente', ordenar: 'nada' }));
    expect(f.status).toBe('');
    expect(f.priority).toBe('');
    expect(f.sort).toBe('recentes');
  });

  it('serializa filtros omitindo valores padrão', () => {
    expect(filtersToParams(EMPTY_FILTERS)).toEqual({});
    expect(filtersToParams({ ...EMPTY_FILTERS, status: 'fechado', q: ' 42 ', sort: 'prioridade' })).toEqual({
      status: 'fechado',
      q: '42',
      ordenar: 'prioridade',
    });
  });

  it('conta filtros ativos', () => {
    expect(countActiveFilters(EMPTY_FILTERS)).toBe(0);
    expect(countActiveFilters({ ...EMPTY_FILTERS, status: 'aberto', q: 'vpn', sort: 'sla' })).toBe(2);
  });

  it('normaliza texto removendo acentos e caixa', () => {
    expect(normalizeText('  CríTICA ')).toBe('critica');
  });

  const tickets = [
    ticket({ id: 'a', protocol: 'ATD-2026-0001', createdAt: new Date(NOW - 1 * HOUR).toISOString() }),
    ticket({ id: 'b', protocol: 'ATD-2026-0002', status: 'resolvido', priority: 'baixa', category: 'hardware', assigneeId: null, subject: 'Impressora', tags: [], createdAt: new Date(NOW - 5 * HOUR).toISOString(), resolvedAt: new Date(NOW).toISOString() }),
    ticket({ id: 'c', protocol: 'ATD-2026-0003', priority: 'critica', assigneeId: 'ag-ana', subject: 'Servidor indisponível', createdAt: new Date(NOW - 2 * HOUR).toISOString(), slaDueAt: new Date(NOW - 1 * HOUR).toISOString() }),
  ];

  it('filtra por status, prioridade, categoria e responsável', () => {
    expect(applyFilters(tickets, { ...EMPTY_FILTERS, status: 'resolvido' }, NOW).map((t) => t.id)).toEqual(['b']);
    expect(applyFilters(tickets, { ...EMPTY_FILTERS, priority: 'critica' }, NOW).map((t) => t.id)).toEqual(['c']);
    expect(applyFilters(tickets, { ...EMPTY_FILTERS, category: 'hardware' }, NOW).map((t) => t.id)).toEqual(['b']);
    expect(applyFilters(tickets, { ...EMPTY_FILTERS, assignee: 'none' }, NOW).map((t) => t.id)).toEqual(['b']);
    expect(applyFilters(tickets, { ...EMPTY_FILTERS, assignee: 'ag-ana' }, NOW).map((t) => t.id)).toEqual(['c']);
  });

  it('busca por protocolo, texto e ignora acentos', () => {
    expect(applyFilters(tickets, { ...EMPTY_FILTERS, q: 'atd-2026-0003' }, NOW).map((t) => t.id)).toEqual(['c']);
    expect(applyFilters(tickets, { ...EMPTY_FILTERS, q: 'impressóra' }, NOW).map((t) => t.id)).toEqual(['b']);
    expect(applyFilters(tickets, { ...EMPTY_FILTERS, q: 'marina' }, NOW)).toHaveLength(3);
  });

  it('ordena por mais recentes, SLA mais crítico e prioridade', () => {
    expect(applyFilters(tickets, EMPTY_FILTERS, NOW).map((t) => t.id)).toEqual(['a', 'c', 'b']);
    expect(applyFilters(tickets, { ...EMPTY_FILTERS, sort: 'sla' }, NOW)[0].id).toBe('c');
    expect(applyFilters(tickets, { ...EMPTY_FILTERS, sort: 'prioridade' }, NOW).map((t) => t.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('Validadores', () => {
  it('aceita e-mails corporativos e rejeita provedores gratuitos', () => {
    expect(isCorporateEmail('ana@empresa.com.br')).toBe(true);
    expect(isCorporateEmail('ana@ti.empresa.com.br')).toBe(true);
    expect(isCorporateEmail('ana@gmail.com')).toBe(false);
    expect(isCorporateEmail('invalido')).toBe(false);
  });

  it('corporateEmailValidator retorna erros específicos', () => {
    expect(corporateEmailValidator(new FormControl(''))).toBeNull();
    expect(corporateEmailValidator(new FormControl('abc'))).toEqual({ email: true });
    expect(corporateEmailValidator(new FormControl('a@hotmail.com'))).toEqual({ corporateEmail: true });
    expect(corporateEmailValidator(new FormControl('a@empresa.com'))).toBeNull();
  });

  it('trimmedMinLength ignora espaços nas extremidades', () => {
    const v = trimmedMinLength(20);
    expect(v(new FormControl('   curto   '))).toEqual({ trimmedMinLength: { requiredLength: 20, actualLength: 5 } });
    expect(v(new FormControl('Uma descrição suficientemente longa'))).toBeNull();
  });

  it('notBlankValidator rejeita apenas espaços', () => {
    expect(notBlankValidator(new FormControl('   '))).toEqual({ blank: true });
    expect(notBlankValidator(new FormControl('ok'))).toBeNull();
  });

  it('tagValidator aceita letras, números e hífen', () => {
    expect(tagValidator(new FormControl('rede-1'))).toBeNull();
    expect(tagValidator(new FormControl('a b'))).toEqual({ tag: true });
    expect(tagValidator(new FormControl('x'))).toEqual({ tag: true });
  });

  it('gera o próximo protocolo sequencial', () => {
    expect(nextProtocol(['ATD-2026-0007', 'ATD-2026-0042', 'ATD-2025-0999'], 2026)).toBe('ATD-2026-0043');
    expect(nextProtocol([], 2027)).toBe('ATD-2027-0001');
  });
});

describe('Base de conhecimento (busca e sugestões)', () => {
  it('sugere artigos relacionados ao assunto digitado', () => {
    const result = suggestArticles(KB_ARTICLES, 'esqueci minha senha do e-mail');
    expect(result[0].slug).toBe('redefinir-senha-corporativa');
  });

  it('não sugere nada sem termos relevantes', () => {
    expect(suggestArticles(KB_ARTICLES, '')).toEqual([]);
    expect(suggestArticles(KB_ARTICLES, 'de a o')).toEqual([]);
  });

  it('limita a quantidade de sugestões', () => {
    expect(suggestArticles(KB_ARTICLES, 'vpn wifi senha impressora office', '', 2).length).toBeLessThanOrEqual(2);
  });

  it('busca artigos por texto e categoria', () => {
    expect(searchArticles(KB_ARTICLES, 'impressora', '').map((a) => a.slug)).toContain('impressora-offline');
    expect(searchArticles(KB_ARTICLES, '', 'financeiro')).toHaveLength(2);
    expect(searchArticles(KB_ARTICLES, 'vpn', 'hardware')).toHaveLength(0);
  });

  it('calcula a taxa de utilidade', () => {
    expect(helpfulRate({ ...KB_ARTICLES[0], helpful: 3, notHelpful: 1 })).toBe(75);
    expect(helpfulRate({ ...KB_ARTICLES[0], helpful: 0, notHelpful: 0 })).toBeNull();
  });
});

describe('Dados de exemplo', () => {
  it('gera chamados com protocolos no formato ATD-2026-XXXX e prazos coerentes', () => {
    const tickets = seedTickets(NOW);
    expect(tickets.length).toBeGreaterThanOrEqual(15);
    for (const t of tickets) {
      expect(t.protocol).toMatch(/^ATD-2026-\d{4}$/);
      expect(new Date(t.slaDueAt).getTime()).toBe(slaDeadline(t.createdAt, t.priority).getTime());
    }
  });
});

describe('Backend simulado, interceptor e HttpClient', () => {
  let storage: MemoryStorage;
  let api: HelpdeskApi;

  beforeEach(() => {
    storage = new MemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([mockApiInterceptor])),
        { provide: APP_STORAGE, useValue: storage },
        { provide: API_LATENCY_MS, useValue: 0 },
      ],
    });
    api = TestBed.inject(HelpdeskApi);
  });

  it('lista os chamados de exemplo via HttpClient', async () => {
    const tickets = await firstValueFrom(api.listTickets());
    expect(tickets.length).toBe(seedTickets().length);
    expect(storage.getItem('atendedesk:tickets:v1')).toBeTruthy();
  });

  it('busca um chamado pelo protocolo e retorna 404 para inexistente', async () => {
    const t = await firstValueFrom(api.getTicket('ATD-2026-0058'));
    expect(t.subject).toContain('VPN');
    await expect(firstValueFrom(api.getTicket('ATD-0000-0000'))).rejects.toMatchObject({ status: 404 });
  });

  it('cria chamado com protocolo sequencial, prioridade pela matriz e SLA', async () => {
    const created = await firstValueFrom(
      api.createTicket({
        subject: 'Sem acesso ao ERP',
        description: 'Não consigo acessar o ERP desde hoje cedo.',
        category: 'sistemas',
        impact: 'alto',
        urgency: 'alto',
        requesterName: 'Novo Usuário',
        requesterEmail: 'novo@empresa.com.br',
        tags: ['erp'],
      }),
    );
    expect(created.protocol).toBe('ATD-2026-0059');
    expect(created.priority).toBe('critica');
    expect(created.status).toBe('aberto');
    expect(new Date(created.slaDueAt).getTime() - new Date(created.createdAt).getTime()).toBe(2 * HOUR);
    expect(created.timeline.some((e) => e.kind === 'auditoria')).toBe(true);
    const all = await firstValueFrom(api.listTickets());
    expect(all[0].id).toBe(created.id);
  });

  it('rejeita criação com e-mail não corporativo', async () => {
    await expect(
      firstValueFrom(
        api.createTicket({
          subject: 'Teste',
          description: 'Descrição longa o suficiente para passar',
          category: 'sistemas',
          impact: 'baixo',
          urgency: 'baixo',
          requesterName: 'X Y',
          requesterEmail: 'x@gmail.com',
          tags: [],
        }),
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('registra primeira resposta do agente e move Aberto para Em Andamento', async () => {
    const updated = await firstValueFrom(api.reply('ATD-2026-0044', { kind: 'agente', body: 'Estamos verificando.' }));
    expect(updated.firstResponseAt).not.toBeNull();
    expect(updated.status).toBe('em_andamento');
    expect(updated.timeline.at(-1)?.kind).toBe('auditoria');
  });

  it('adiciona notas internas sem alterar status', async () => {
    const updated = await firstValueFrom(api.reply('ATD-2026-0054', { kind: 'nota_interna', body: 'Verificar com RH.' }));
    expect(updated.status).toBe('aberto');
    expect(updated.timeline.at(-1)?.kind).toBe('nota_interna');
  });

  it('rejeita respostas vazias', async () => {
    await expect(firstValueFrom(api.reply('ATD-2026-0054', { kind: 'agente', body: '   ' }))).rejects.toMatchObject({ status: 400 });
  });

  it('altera status e registra auditoria, marcando resolução', async () => {
    const updated = await firstValueFrom(api.changeStatus('ATD-2026-0054', 'resolvido'));
    expect(updated.status).toBe('resolvido');
    expect(updated.resolvedAt).not.toBeNull();
    expect(updated.timeline.at(-1)?.body).toBe('Status alterado de Aberto para Resolvido.');
  });

  it('reabre chamado limpando a data de resolução', async () => {
    const updated = await firstValueFrom(api.changeStatus('ATD-2026-0051', 'em_andamento'));
    expect(updated.resolvedAt).toBeNull();
  });

  it('reatribui agente com auditoria', async () => {
    const updated = await firstValueFrom(api.assign('ATD-2026-0054', { assigneeId: 'ag-carla' }));
    expect(updated.assigneeId).toBe('ag-carla');
    expect(updated.timeline.at(-1)?.body).toBe('Responsável alterado de Não atribuído para Carla Mendes.');
    const unassigned = await firstValueFrom(api.assign('ATD-2026-0054', { assigneeId: null }));
    expect(unassigned.assigneeId).toBeNull();
  });

  it('rejeita agente inexistente', async () => {
    await expect(firstValueFrom(api.assign('ATD-2026-0054', { assigneeId: 'ninguem' }))).rejects.toMatchObject({ status: 400 });
  });

  it('persiste alterações no storage', async () => {
    await firstValueFrom(api.changeStatus('ATD-2026-0054', 'fechado'));
    const stored = JSON.parse(storage.getItem('atendedesk:tickets:v1') as string) as Ticket[];
    expect(stored.find((t) => t.protocol === 'ATD-2026-0054')?.status).toBe('fechado');
  });

  it('incrementa visualizações do artigo e registra votos sem duplicar', async () => {
    const article = await firstValueFrom(api.getArticle('configurar-vpn'));
    expect(article.views).toBe(968);
    expect(article.vote).toBeNull();
    const yes = await firstValueFrom(api.voteArticle('configurar-vpn', 'sim'));
    expect(yes.helpful).toBe(202);
    const again = await firstValueFrom(api.voteArticle('configurar-vpn', 'sim'));
    expect(again.helpful).toBe(202);
    const no = await firstValueFrom(api.voteArticle('configurar-vpn', 'nao'));
    expect(no.helpful).toBe(201);
    expect(no.notHelpful).toBe(35);
    expect(JSON.parse(storage.getItem('atendedesk:kb-votes:v1') as string)['kb-2']).toBe('nao');
  });

  it('retorna 404 para artigo inexistente e rota desconhecida', async () => {
    await expect(firstValueFrom(api.getArticle('nada'))).rejects.toMatchObject({ status: 404 });
    const http = TestBed.inject(HttpClient);
    await expect(firstValueFrom(http.get('/api/desconhecido'))).rejects.toMatchObject({ status: 404 });
  });

  it('calcula métricas do painel', async () => {
    const m = await firstValueFrom(api.metrics()) as Metrics;
    expect(m.total).toBe(16);
    expect(m.open).toBe(10);
    expect(m.critical).toBe(2);
    expect(m.slaCompliance).toBeGreaterThanOrEqual(0);
    expect(m.slaCompliance).toBeLessThanOrEqual(100);
    expect(m.csat).toBeCloseTo(4.3, 1);
    expect(m.byCategory.reduce((a, c) => a + c.count, 0)).toBe(16);
    expect(m.byStatus.reduce((a, c) => a + c.count, 0)).toBe(16);
    expect(m.byAgent).toHaveLength(4);
  });

  it('restaura os dados de exemplo', async () => {
    await firstValueFrom(api.changeStatus('ATD-2026-0054', 'fechado'));
    const restored = await firstValueFrom(api.reset());
    expect(restored.find((t) => t.protocol === 'ATD-2026-0054')?.status).toBe('aberto');
  });

  it('não intercepta URLs fora de /api', async () => {
    const backend = TestBed.inject(MOCK_BACKEND);
    const spy = vi.spyOn(backend, 'handle');
    const http = TestBed.inject(HttpClient);
    // sem backend HTTP real: a requisição segue adiante e falha no jsdom, mas não passa pelo backend simulado
    await firstValueFrom(http.get('http://localhost/outro.json')).catch(() => undefined);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('TicketStore', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([mockApiInterceptor])),
        { provide: APP_STORAGE, useValue: new MemoryStorage() },
        { provide: API_LATENCY_MS, useValue: 0 },
      ],
    });
  });

  it('carrega chamados e expõe a contagem em aberto', async () => {
    const store = TestBed.inject(TicketStore);
    store.load();
    await new Promise((r) => setTimeout(r, 0));
    expect(store.loaded()).toBe(true);
    expect(store.tickets()).toHaveLength(16);
    expect(store.openCount()).toBe(10);
    expect(store.byId('atd-2026-0058')?.id).toBe('t-58');
  });

  it('insere e atualiza chamados com upsert', () => {
    const store = TestBed.inject(TicketStore);
    const t = ticket();
    store.upsert(t);
    expect(store.tickets()).toHaveLength(1);
    store.upsert({ ...t, status: 'fechado' });
    expect(store.tickets()).toHaveLength(1);
    expect(store.tickets()[0].status).toBe('fechado');
  });
});

describe('ThemeService', () => {
  it('alterna o tema e persiste no storage', () => {
    const storage = new MemoryStorage();
    TestBed.configureTestingModule({ providers: [{ provide: APP_STORAGE, useValue: storage }] });
    const theme = TestBed.inject(ThemeService);
    const initial = theme.theme();
    theme.toggle();
    TestBed.tick();
    expect(theme.theme()).not.toBe(initial);
    expect(storage.getItem(THEME_KEY)).toBe(theme.theme());
    expect(document.documentElement.getAttribute('data-theme')).toBe(theme.theme());
  });

  it('restaura o tema salvo', () => {
    const storage = new MemoryStorage();
    storage.setItem(THEME_KEY, 'dark');
    TestBed.configureTestingModule({ providers: [{ provide: APP_STORAGE, useValue: storage }] });
    expect(TestBed.inject(ThemeService).theme()).toBe('dark');
  });
});

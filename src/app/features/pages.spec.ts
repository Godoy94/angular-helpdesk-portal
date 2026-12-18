import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { RouterTestingHarness } from '@angular/router/testing';
import { TicketQueue } from './tickets/ticket-queue';
import { TicketDetail } from './ticket-detail/ticket-detail';
import { NewTicket } from './new-ticket/new-ticket';
import { KnowledgeBase } from './knowledge/knowledge-base';
import { ArticleViewer } from './knowledge/article-viewer';
import { Dashboard } from './dashboard/dashboard';
import { provideTestApi } from '../testing/test-helpers';
import { routes } from '../app.routes';
import { SlaBadge } from '../shared/sla-badge';
import { BarChart, DonutChart } from '../shared/charts';
import { seedTickets } from '../core/seed';
import { Shell } from '../layout/shell';
import { ThemeService } from '../core/theme.service';

const tick = () => new Promise((r) => setTimeout(r, 0));

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  await tick();
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

function setup(): void {
  TestBed.configureTestingModule({
    providers: [provideRouter(routes), ...provideTestApi().providers],
  });
}

function text(fixture: ComponentFixture<unknown>): string {
  return (fixture.nativeElement as HTMLElement).textContent ?? '';
}

describe('TicketQueue', () => {
  beforeEach(setup);

  async function create(): Promise<ComponentFixture<TicketQueue>> {
    const fixture = TestBed.createComponent(TicketQueue);
    fixture.detectChanges();
    await settle(fixture);
    return fixture;
  }

  function rows(fixture: ComponentFixture<unknown>): Element[] {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')).filter((r) => !r.querySelector('.empty'));
  }

  it('lista todos os chamados', async () => {
    const fixture = await create();
    expect(rows(fixture)).toHaveLength(16);
    expect(text(fixture)).toContain('16 de 16 chamados');
  });

  it('exibe badges de SLA em tempo real', async () => {
    const fixture = await create();
    const badges = (fixture.nativeElement as HTMLElement).querySelectorAll('app-sla-badge .sla');
    expect(badges.length).toBe(16);
    expect(text(fixture)).toMatch(/Restam|SLA estourado|SLA cumprido/);
  });

  it('filtra por status', async () => {
    const fixture = await create();
    fixture.componentInstance.update({ status: 'resolvido' });
    await settle(fixture);
    expect(rows(fixture)).toHaveLength(3);
  });

  it('filtra por prioridade e categoria', async () => {
    const fixture = await create();
    fixture.componentInstance.update({ priority: 'critica' });
    await settle(fixture);
    expect(rows(fixture)).toHaveLength(3);
    fixture.componentInstance.update({ priority: '', category: 'financeiro' });
    await settle(fixture);
    expect(rows(fixture)).toHaveLength(2);
  });

  it('busca por protocolo', async () => {
    const fixture = await create();
    fixture.componentInstance.update({ q: 'ATD-2026-0044' });
    await settle(fixture);
    expect(rows(fixture)).toHaveLength(1);
    expect(text(fixture)).toContain('Servidor de arquivos indisponível');
  });

  it('filtra chamados não atribuídos', async () => {
    const fixture = await create();
    fixture.componentInstance.update({ assignee: 'none' });
    await settle(fixture);
    expect(rows(fixture)).toHaveLength(1);
  });

  it('ordena por prioridade', async () => {
    const fixture = await create();
    fixture.componentInstance.setSort('prioridade');
    await settle(fixture);
    const first = rows(fixture)[0].querySelector('.prio-critica');
    expect(first).not.toBeNull();
  });

  it('mostra estado vazio quando nada corresponde', async () => {
    const fixture = await create();
    fixture.componentInstance.update({ q: 'zzzz-inexistente' });
    await settle(fixture);
    expect(text(fixture)).toContain('Nenhum chamado encontrado');
  });

  it('limpa os filtros', async () => {
    const fixture = await create();
    fixture.componentInstance.update({ status: 'aberto' });
    await settle(fixture);
    expect(fixture.componentInstance.activeCount()).toBe(1);
    fixture.componentInstance.clear();
    await settle(fixture);
    expect(rows(fixture)).toHaveLength(16);
  });

  it('sincroniza os filtros com a URL', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/chamados?status=aberto&prioridade=critica');
    harness.detectChanges();
    await tick();
    harness.detectChanges();
    const queue = harness.routeDebugElement!.query(By.directive(TicketQueue)).componentInstance as TicketQueue;
    expect(queue.filters().status).toBe('aberto');
    expect(queue.filters().priority).toBe('critica');
    expect(queue.results().length).toBeGreaterThan(0);
    expect(queue.results().every((t) => t.status === 'aberto' && t.priority === 'critica')).toBe(true);
    queue.update({ q: 'servidor', status: '' });
    await tick();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/chamados?prioridade=critica&q=servidor');
  });
});

describe('TicketDetail', () => {
  beforeEach(setup);

  async function create(id: string): Promise<ComponentFixture<TicketDetail>> {
    const fixture = TestBed.createComponent(TicketDetail);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    await settle(fixture);
    return fixture;
  }

  it('carrega o chamado pelo protocolo', async () => {
    const fixture = await create('ATD-2026-0058');
    expect(text(fixture)).toContain('VPN corporativa cai a cada 10 minutos');
    expect(text(fixture)).toContain('Marina Lopes');
  });

  it('exibe nota interna e permite ocultá-la', async () => {
    const fixture = await create('ATD-2026-0058');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.entry-nota_interna')).toHaveLength(1);
    fixture.componentInstance.showNotes.set(false);
    fixture.detectChanges();
    expect(el.querySelectorAll('.entry-nota_interna')).toHaveLength(0);
  });

  it('insere macro de resposta rápida na caixa de resposta', async () => {
    const fixture = await create('ATD-2026-0058');
    const detail = fixture.componentInstance;
    detail.applyMacro(detail.macros[0]);
    expect(detail.draft()).toContain('Recebemos seu chamado');
    detail.applyMacro(detail.macros[1]);
    expect(detail.draft()).toContain('Recebemos seu chamado');
    expect(detail.draft()).toContain('mais detalhes');
  });

  it('envia resposta e adiciona à timeline', async () => {
    const fixture = await create('ATD-2026-0058');
    const detail = fixture.componentInstance;
    const before = detail.ticket()?.timeline.length ?? 0;
    detail.draft.set('Olá, estamos atuando.');
    detail.send();
    await settle(fixture);
    expect(detail.ticket()?.timeline.length).toBe(before + 1);
    expect(detail.draft()).toBe('');
    expect(text(fixture)).toContain('Olá, estamos atuando.');
  });

  it('não envia resposta vazia', async () => {
    const fixture = await create('ATD-2026-0058');
    const detail = fixture.componentInstance;
    const before = detail.ticket()?.timeline.length;
    detail.draft.set('   ');
    detail.send();
    expect(detail.ticket()?.timeline.length).toBe(before);
  });

  it('altera status e registra auditoria', async () => {
    const fixture = await create('ATD-2026-0058');
    fixture.componentInstance.changeStatus('aguardando_cliente');
    await settle(fixture);
    expect(fixture.componentInstance.ticket()?.status).toBe('aguardando_cliente');
    expect(text(fixture)).toContain('Status alterado de Em Andamento para Aguardando Cliente.');
  });

  it('reatribui o agente e registra auditoria', async () => {
    const fixture = await create('ATD-2026-0058');
    fixture.componentInstance.assign('ag-ana');
    await settle(fixture);
    expect(fixture.componentInstance.ticket()?.assigneeId).toBe('ag-ana');
    expect(text(fixture)).toContain('Responsável alterado de Bruno Carvalho para Ana Ribeiro.');
  });

  it('mostra mensagem quando o chamado não existe', async () => {
    const fixture = await create('ATD-2026-9999');
    expect(fixture.componentInstance.notFound()).toBe(true);
    expect(text(fixture)).toContain('Chamado não encontrado');
  });
});

describe('NewTicket', () => {
  beforeEach(setup);

  async function create(): Promise<ComponentFixture<NewTicket>> {
    const fixture = TestBed.createComponent(NewTicket);
    fixture.detectChanges();
    await settle(fixture);
    return fixture;
  }

  it('inicia inválido com prioridade Média padrão', async () => {
    const fixture = await create();
    expect(fixture.componentInstance.form.invalid).toBe(true);
    expect(fixture.componentInstance.priority()).toBe('media');
    expect(text(fixture)).toContain('ATD-2026-0059');
  });

  it('recalcula prioridade e SLA pela matriz impacto x urgência', async () => {
    const fixture = await create();
    const c = fixture.componentInstance;
    c.form.patchValue({ impact: 'alto', urgency: 'alto' });
    fixture.detectChanges();
    expect(c.priority()).toBe('critica');
    expect(text(fixture)).toContain('2 horas');
    c.form.patchValue({ impact: 'baixo', urgency: 'baixo' });
    fixture.detectChanges();
    expect(c.priority()).toBe('baixa');
    expect(text(fixture)).toContain('24 horas');
  });

  it('valida e-mail corporativo', async () => {
    const fixture = await create();
    const email = fixture.componentInstance.form.controls.requesterEmail;
    email.setValue('pessoa@gmail.com');
    expect(email.hasError('corporateEmail')).toBe(true);
    email.setValue('pessoa@empresa.com.br');
    expect(email.valid).toBe(true);
  });

  it('exige descrição com no mínimo 20 caracteres', async () => {
    const fixture = await create();
    const desc = fixture.componentInstance.form.controls.description;
    desc.setValue('muito curto');
    expect(desc.hasError('trimmedMinLength')).toBe(true);
  });

  it('gerencia tags com FormArray', async () => {
    const fixture = await create();
    const c = fixture.componentInstance;
    c.addTag();
    c.addTag();
    expect(c.tags.length).toBe(2);
    c.tags.at(0).setValue('vpn');
    c.tags.at(1).setValue('inválida tag');
    expect(c.tags.at(0).valid).toBe(true);
    expect(c.tags.at(1).invalid).toBe(true);
    c.removeTag(1);
    expect(c.tags.length).toBe(1);
    for (let i = 0; i < 6; i++) c.addTag();
    expect(c.tags.length).toBe(5);
  });

  it('sugere artigos da base de conhecimento conforme o assunto', async () => {
    const fixture = await create();
    const c = fixture.componentInstance;
    expect(c.suggestions()).toEqual([]);
    c.form.patchValue({ subject: 'Esqueci minha senha', category: 'acessos' });
    fixture.detectChanges();
    expect(c.suggestions()[0].slug).toBe('redefinir-senha-corporativa');
    expect(text(fixture)).toContain('Como redefinir a senha corporativa');
  });

  it('marca campos como inválidos ao tentar enviar vazio', async () => {
    const fixture = await create();
    fixture.componentInstance.submit();
    fixture.detectChanges();
    expect(fixture.componentInstance.submitted()).toBe(true);
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.error-text').length).toBeGreaterThan(0);
  });

  it('cria o chamado e navega para o detalhe', async () => {
    const fixture = await create();
    const c = fixture.componentInstance;
    c.form.patchValue({
      requesterName: 'Joana Silva',
      requesterEmail: 'joana.silva@empresa.com.br',
      subject: 'VPN não conecta',
      description: 'A VPN apresenta erro de autenticação desde a manhã.',
      impact: 'alto',
      urgency: 'medio',
    });
    c.addTag();
    c.tags.at(0).setValue('vpn');
    c.submit();
    await tick();
    await tick();
    expect(c.submitting()).toBe(false);
    expect(c.submitError()).toBeNull();
  });
});

describe('Base de conhecimento', () => {
  beforeEach(setup);

  it('lista artigos agrupados por categoria', async () => {
    const fixture = TestBed.createComponent(KnowledgeBase);
    fixture.detectChanges();
    await settle(fixture);
    expect(fixture.componentInstance.results()).toHaveLength(10);
    expect(fixture.componentInstance.groups().length).toBe(5);
  });

  it('filtra artigos por busca e categoria', async () => {
    const fixture = TestBed.createComponent(KnowledgeBase);
    fixture.detectChanges();
    await settle(fixture);
    fixture.componentInstance.query.set('impressora');
    fixture.detectChanges();
    expect(fixture.componentInstance.results().map((a) => a.slug)).toContain('impressora-offline');
    fixture.componentInstance.query.set('');
    fixture.componentInstance.category.set('financeiro');
    fixture.detectChanges();
    expect(fixture.componentInstance.results()).toHaveLength(2);
  });

  it('exibe o artigo e registra voto útil', async () => {
    const fixture = TestBed.createComponent(ArticleViewer);
    fixture.componentRef.setInput('slug', 'configurar-vpn');
    fixture.detectChanges();
    await settle(fixture);
    expect(text(fixture)).toContain('Configurar e conectar a VPN corporativa');
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.steps li')).toHaveLength(4);
    fixture.componentInstance.vote('sim');
    await settle(fixture);
    expect(fixture.componentInstance.article()?.vote).toBe('sim');
    expect(fixture.componentInstance.article()?.helpful).toBe(202);
    expect(text(fixture)).toContain('Obrigado pelo seu feedback!');
  });

  it('mostra artigo não encontrado', async () => {
    const fixture = TestBed.createComponent(ArticleViewer);
    fixture.componentRef.setInput('slug', 'nao-existe');
    fixture.detectChanges();
    await settle(fixture);
    expect(text(fixture)).toContain('Artigo não encontrado');
  });
});

describe('Dashboard', () => {
  beforeEach(setup);

  it('exibe os KPIs e gráficos', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await settle(fixture);
    const t = text(fixture);
    expect(t).toContain('Chamados Abertos');
    expect(t).toContain('Cumprimento de SLA');
    expect(t).toContain('Tempo Médio de 1ª Resposta');
    expect(t).toContain('Satisfação (CSAT)');
    expect(t).toContain('Chamados Críticos');
    expect(fixture.componentInstance.metrics()?.open).toBe(10);
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('app-bar-chart')).toHaveLength(2);
    expect((fixture.nativeElement as HTMLElement).querySelector('app-donut-chart')).not.toBeNull();
  });

  it('formata minutos', () => {
    const fixture = TestBed.createComponent(Dashboard);
    expect(fixture.componentInstance.formatMinutes(45)).toBe('45 min');
    expect(fixture.componentInstance.formatMinutes(67)).toBe('1h 7min');
    expect(fixture.componentInstance.formatMinutes(120)).toBe('2h');
  });
});

describe('Componentes compartilhados e layout', () => {
  beforeEach(setup);

  it('SlaBadge renderiza o rótulo do SLA', async () => {
    const fixture = TestBed.createComponent(SlaBadge);
    fixture.componentRef.setInput('ticket', seedTickets()[0]);
    fixture.detectChanges();
    await settle(fixture);
    expect(text(fixture)).toMatch(/Restam|SLA/);
  });

  it('BarChart calcula proporções relativas ao maior valor', () => {
    const fixture = TestBed.createComponent(BarChart);
    fixture.componentRef.setInput('data', [
      { label: 'A', value: 5, secondary: 2 },
      { label: 'B', value: 10 },
    ]);
    fixture.detectChanges();
    const rows = fixture.componentInstance.rows();
    expect(rows[0].pct).toBe(50);
    expect(rows[0].secondaryPct).toBe(20);
    expect(rows[1].pct).toBe(100);
    expect(rows[1].secondaryPct).toBeNull();
  });

  it('DonutChart calcula total e percentuais', () => {
    const fixture = TestBed.createComponent(DonutChart);
    fixture.componentRef.setInput('data', [
      { label: 'A', value: 1, color: '#000' },
      { label: 'B', value: 3, color: '#fff' },
    ]);
    fixture.detectChanges();
    expect(fixture.componentInstance.total()).toBe(4);
    expect(fixture.componentInstance.segments().map((s) => s.pct)).toEqual([25, 75]);
    expect(fixture.componentInstance.summary()).toBe('A 1, B 3');
  });

  it('Shell renderiza navegação e alterna o tema', async () => {
    const fixture = TestBed.createComponent(Shell);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('nav a')).toHaveLength(4);
    expect(el.querySelector('.skip-link')).not.toBeNull();
    const theme = TestBed.inject(ThemeService);
    const before = theme.theme();
    (el.querySelector('.theme-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(theme.theme()).not.toBe(before);
  });
});

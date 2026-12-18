import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ThemeService } from '../core/theme.service';
import { TicketStore } from '../core/ticket.store';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <div class="layout">
      <aside class="sidebar">
        <a routerLink="/painel" class="brand" aria-label="AtendeDesk, ir para o painel">
          <span class="logo" aria-hidden="true">AD</span>
          <span>
            <strong>AtendeDesk</strong>
            <small>Central de Chamados</small>
          </span>
        </a>
        <nav aria-label="Navegação principal">
          <ul>
            @for (item of nav; track item.path) {
              <li>
                <a [routerLink]="item.path" routerLinkActive="active" ariaCurrentWhenActive="page">
                  <span aria-hidden="true">{{ item.icon }}</span>
                  {{ item.label }}
                  @if (item.path === '/chamados' && store.openCount() > 0) {
                    <span class="count" [attr.aria-label]="store.openCount() + ' chamados em aberto'">{{ store.openCount() }}</span>
                  }
                </a>
              </li>
            }
          </ul>
        </nav>
        <div class="sidebar-footer">
          <button type="button" class="btn btn-ghost reset" (click)="resetData()">Restaurar dados de exemplo</button>
        </div>
      </aside>

      <div class="main">
        <header class="topbar">
          <span class="topbar-title">Helpdesk de TI · Ambiente de demonstração</span>
          <button
            type="button"
            class="btn btn-ghost theme-toggle"
            (click)="theme.toggle()"
            [attr.aria-pressed]="theme.theme() === 'dark'"
            [attr.aria-label]="theme.theme() === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'"
          >
            <span aria-hidden="true">{{ theme.theme() === 'dark' ? '☀️' : '🌙' }}</span>
            {{ theme.theme() === 'dark' ? 'Tema claro' : 'Tema escuro' }}
          </button>
        </header>
        <main id="conteudo" tabindex="-1">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: 250px 1fr; min-height: 100vh; }
    .sidebar { background: var(--sidebar); color: var(--sidebar-text); display: flex; flex-direction: column; padding: 20px 14px; gap: 24px; position: sticky; top: 0; height: 100vh; }
    .brand { display: flex; align-items: center; gap: 10px; color: #fff; text-decoration: none; padding: 0 6px; }
    .brand small { display: block; color: #94a3b8; font-size: 0.75rem; }
    .logo { width: 38px; height: 38px; border-radius: 10px; background: linear-gradient(135deg, #6366f1, #8b5cf6); display: grid; place-items: center; font-weight: 800; }
    nav ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
    nav a { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 8px; color: var(--sidebar-text); text-decoration: none; font-weight: 500; }
    nav a:hover { background: rgba(255, 255, 255, 0.06); color: #fff; }
    nav a.active { background: #4f46e5; color: #fff; }
    .count { margin-left: auto; background: rgba(255, 255, 255, 0.18); border-radius: 999px; padding: 0 8px; font-size: 0.75rem; }
    .sidebar-footer { margin-top: auto; }
    .reset { width: 100%; color: var(--sidebar-text); border-color: rgba(255, 255, 255, 0.15); font-size: 0.82rem; }
    .reset:hover { background: rgba(255, 255, 255, 0.08); }
    .main { display: flex; flex-direction: column; min-width: 0; }
    .topbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 28px; border-bottom: 1px solid var(--border); background: var(--surface); }
    .topbar-title { color: var(--muted); font-size: 0.88rem; }
    main { padding: 24px 28px 40px; outline: none; }
    @media (max-width: 860px) {
      .layout { grid-template-columns: 1fr; }
      .sidebar { position: static; height: auto; flex-direction: row; flex-wrap: wrap; align-items: center; padding: 12px 16px; gap: 12px; }
      nav { width: 100%; }
      nav ul { display: grid; grid-template-columns: 1fr 1fr; }
      nav a { padding: 8px 10px; font-size: 0.9rem; }
      .sidebar-footer { margin-top: 0; }
      .topbar { padding: 10px 16px; }
      main { padding: 16px; }
    }
  `,
})
export class Shell {
  readonly theme = inject(ThemeService);
  readonly store = inject(TicketStore);

  readonly nav = [
    { path: '/painel', label: 'Painel de SLA', icon: '📊' },
    { path: '/chamados', label: 'Fila de Chamados', icon: '📥' },
    { path: '/novo', label: 'Abrir Chamado', icon: '➕' },
    { path: '/base-conhecimento', label: 'Base de Conhecimento', icon: '📚' },
  ];

  constructor() {
    this.store.load();
  }

  resetData(): void {
    this.store.reset().subscribe();
  }
}

import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'painel' },
      {
        path: 'painel',
        title: 'Painel de SLA · AtendeDesk',
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'chamados',
        title: 'Fila de Chamados · AtendeDesk',
        loadComponent: () => import('./features/tickets/ticket-queue').then((m) => m.TicketQueue),
      },
      {
        path: 'chamados/:id',
        title: 'Detalhe do Chamado · AtendeDesk',
        loadComponent: () => import('./features/ticket-detail/ticket-detail').then((m) => m.TicketDetail),
      },
      {
        path: 'novo',
        title: 'Abrir Chamado · AtendeDesk',
        loadComponent: () => import('./features/new-ticket/new-ticket').then((m) => m.NewTicket),
      },
      {
        path: 'base-conhecimento',
        title: 'Base de Conhecimento · AtendeDesk',
        loadComponent: () => import('./features/knowledge/knowledge-base').then((m) => m.KnowledgeBase),
      },
      {
        path: 'base-conhecimento/:slug',
        title: 'Artigo · AtendeDesk',
        loadComponent: () => import('./features/knowledge/article-viewer').then((m) => m.ArticleViewer),
      },
      { path: '**', title: 'Página não encontrada · AtendeDesk', loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound) },
    ],
  },
];

# AtendeDesk — Central de Chamados & Helpdesk IT

Portal corporativo de atendimento e chamados de TI (Enterprise IT Service Desk & Ticketing) construído com **Angular 22**, standalone components, **Signals**, RxJS e formulários reativos. Todos os dados são simulados e persistidos no `localStorage` — não é necessário backend nem chave de API.

![Screenshot](docs/screenshot.png)

## Funcionalidades

- **Fila de Chamados com filtros na URL** — status, prioridade, categoria, responsável e busca por texto/protocolo (ex.: `ATD-2026-0042`) sincronizados com os *queryParams* do Angular Router, permitindo compartilhar a visão filtrada.
- **Ordenação** por mais recentes, SLA mais crítico ou prioridade.
- **SLA em tempo real** — badges com contagem regressiva ("Restam 1h 24m") ou estouro ("SLA estourado há 40m"), atualizados por RxJS `interval` + Signals e com cores por estado (no prazo, atenção, estourado, cumprido).
- **Detalhe do Chamado & Conversa** — barra lateral com metadados (status, prioridade, categoria, solicitante, agente, meta de SLA, consumo do SLA, tags), timeline diferenciando mensagens do Solicitante, do Agente e Notas Internas (destacadas e ocultáveis).
- **Respostas rápidas (macros)** que inserem textos prontos na caixa de resposta.
- **Transições de status e reatribuição de agente** com registros automáticos de auditoria na timeline.
- **Abertura de Chamado com Reactive Forms** — `FormGroup`, `FormBuilder`, `FormArray` para tags e validadores customizados (e-mail corporativo, tamanho mínimo da descrição, geração automática de protocolo).
- **Matriz Impacto x Urgência** que calcula a prioridade (Crítica = 2h, Alta = 4h, Média = 8h, Baixa = 24h) e mostra a prévia do prazo de SLA em tempo real.
- **Sugestões da Base de Conhecimento** em tempo real a partir do assunto/categoria, para desviar chamados.
- **Base de Conhecimento / FAQ** — catálogo pesquisável agrupado por categoria, visualizador com passo a passo e votação "Este artigo foi útil? Sim / Não" persistida no `localStorage`.
- **Painel de SLA & Métricas** — KPIs (Chamados Abertos, Cumprimento de SLA, Tempo Médio de 1ª Resposta, CSAT, Chamados Críticos) e gráficos SVG responsivos (volume por categoria, distribuição por status, desempenho por agente).
- **UX e acessibilidade** — interface em pt-BR, responsiva (desktop e mobile), tema claro/escuro persistido, navegação por teclado, atributos ARIA, HTML semântico e link "pular para o conteúdo".
- **API simulada** via `HttpClient` + interceptor funcional que responde a `/api/*` e persiste tudo no `localStorage`.

## Stack

- Angular 22 (standalone, Signals, control flow `@if`/`@for`, `inject()`, rotas lazy-loaded)
- TypeScript (strict) · RxJS · Angular Router · Reactive Forms · HttpClient
- SCSS com design tokens e tema claro/escuro
- Vitest (testes unitários) · ESLint (angular-eslint) · GitHub Actions

## Estrutura de pastas

```
src/
├── app/
│   ├── core/                 # domínio, SLA, filtros, validadores, API simulada, store, tema
│   │   ├── models.ts
│   │   ├── sla.ts            # matriz impacto x urgência e cálculo de SLA
│   │   ├── filters.ts        # filtros <-> queryParams, busca e ordenação
│   │   ├── validators.ts     # validadores customizados e geração de protocolo
│   │   ├── kb.ts             # busca e sugestões da base de conhecimento
│   │   ├── seed.ts           # dados de exemplo
│   │   ├── mock-backend.ts   # backend simulado persistido em localStorage
│   │   ├── mock-api.interceptor.ts
│   │   ├── api.service.ts    # cliente HttpClient
│   │   ├── ticket.store.ts   # estado compartilhado com Signals
│   │   ├── clock.service.ts  # relógio reativo (RxJS interval)
│   │   └── theme.service.ts
│   ├── layout/shell.ts       # layout com menu lateral e alternância de tema
│   ├── features/
│   │   ├── dashboard/        # Painel de SLA & Métricas
│   │   ├── tickets/          # Fila de Chamados
│   │   ├── ticket-detail/    # Detalhe & Conversa
│   │   ├── new-ticket/       # Abertura de Chamado
│   │   ├── knowledge/        # Base de Conhecimento e artigo
│   │   └── not-found/
│   ├── shared/               # badge de SLA e gráficos SVG
│   └── testing/              # utilitários de teste
├── styles.scss
└── index.html
docs/screenshot.png
.github/workflows/ci.yml
```

## Como executar

```bash
npm install
npm start        # http://localhost:4200
npm test         # testes unitários (Vitest, sem watch)
npm run lint     # ESLint
npm run build    # build de produção em dist/
```

## Autor

Desenvolvido por **Gustavo Godoy Domingues** — [GitHub](https://github.com/Godoy94) · [LinkedIn](https://www.linkedin.com/in/gustavogodoy1994/)

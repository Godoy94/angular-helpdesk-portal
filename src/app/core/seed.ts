import { Category, EntryKind, KbArticle, Level, Priority, Ticket, TicketStatus, TimelineEntry } from './models';
import { slaDeadline } from './sla';

const MINUTE = 60_000;

interface SeedTicket {
  n: number;
  subject: string;
  description: string;
  status: TicketStatus;
  priority: Priority;
  category: Category;
  impact: Level;
  urgency: Level;
  requester: [string, string];
  assigneeId: string | null;
  tags: string[];
  /** Minutos atrás em que foi criado. */
  createdAgo: number;
  firstResponseAfter?: number;
  resolvedAfter?: number;
  csat?: number;
  messages?: [EntryKind, string, string, number][];
}

const SEED: SeedTicket[] = [
  {
    n: 58, subject: 'VPN corporativa cai a cada 10 minutos', description: 'Desde a manhã a VPN desconecta repetidamente e impede o acesso ao ERP. Afeta toda a equipe do financeiro.',
    status: 'em_andamento', priority: 'critica', category: 'infraestrutura', impact: 'alto', urgency: 'alto',
    requester: ['Marina Lopes', 'marina.lopes@empresa.com.br'], assigneeId: 'ag-bruno', tags: ['vpn', 'rede'],
    createdAgo: 95, firstResponseAfter: 12,
    messages: [['agente', 'Bruno Carvalho', 'Olá, Marina! Já identificamos instabilidade no concentrador VPN e estamos atuando.', 12], ['nota_interna', 'Bruno Carvalho', 'Logs apontam para o firmware do firewall. Abrir chamado com o fornecedor.', 30]],
  },
  {
    n: 57, subject: 'Reset de senha do e-mail corporativo', description: 'Esqueci minha senha e a conta foi bloqueada após várias tentativas.',
    status: 'aberto', priority: 'alta', category: 'acessos', impact: 'medio', urgency: 'alto',
    requester: ['Paulo Henrique', 'paulo.henrique@empresa.com.br'], assigneeId: 'ag-diego', tags: ['senha'],
    createdAgo: 170,
  },
  {
    n: 56, subject: 'Erro ao emitir nota fiscal no ERP', description: 'Ao emitir NF-e o sistema retorna "Falha na comunicação com a SEFAZ".',
    status: 'aguardando_cliente', priority: 'alta', category: 'sistemas', impact: 'alto', urgency: 'medio',
    requester: ['Juliana Prado', 'juliana.prado@empresa.com.br'], assigneeId: 'ag-carla', tags: ['erp', 'nfe'],
    createdAgo: 300, firstResponseAfter: 45,
    messages: [['agente', 'Carla Mendes', 'Pode nos enviar um print da mensagem de erro e o número da nota?', 45]],
  },
  {
    n: 55, subject: 'Notebook não liga após atualização', description: 'O notebook fica com a tela preta depois da atualização do sistema operacional.',
    status: 'em_andamento', priority: 'media', category: 'hardware', impact: 'medio', urgency: 'medio',
    requester: ['Rafael Nunes', 'rafael.nunes@empresa.com.br'], assigneeId: 'ag-ana', tags: ['notebook'],
    createdAgo: 200, firstResponseAfter: 20,
  },
  {
    n: 54, subject: 'Acesso ao sistema de folha de pagamento', description: 'Preciso de acesso de consulta ao sistema de folha para fechamento do mês.',
    status: 'aberto', priority: 'media', category: 'acessos', impact: 'medio', urgency: 'medio',
    requester: ['Camila Duarte', 'camila.duarte@empresa.com.br'], assigneeId: null, tags: ['acesso', 'rh'],
    createdAgo: 60,
  },
  {
    n: 53, subject: 'Impressora do 3º andar sem toner', description: 'A impressora compartilhada do 3º andar está sem toner e há documentos para imprimir.',
    status: 'aberto', priority: 'baixa', category: 'hardware', impact: 'baixo', urgency: 'baixo',
    requester: ['Lucas Ferreira', 'lucas.ferreira@empresa.com.br'], assigneeId: 'ag-ana', tags: ['impressora'],
    createdAgo: 600,
  },
  {
    n: 52, subject: 'Divergência no relatório de contas a pagar', description: 'O relatório do módulo financeiro mostra valores diferentes do extrato bancário.',
    status: 'em_andamento', priority: 'alta', category: 'financeiro', impact: 'alto', urgency: 'medio',
    requester: ['Fernanda Alves', 'fernanda.alves@empresa.com.br'], assigneeId: 'ag-carla', tags: ['relatório'],
    createdAgo: 150, firstResponseAfter: 35,
  },
  {
    n: 51, subject: 'Wi-Fi instável na sala de reuniões', description: 'O Wi-Fi cai durante as videoconferências na sala de reuniões principal.',
    status: 'resolvido', priority: 'media', category: 'infraestrutura', impact: 'medio', urgency: 'medio',
    requester: ['Thiago Ramos', 'thiago.ramos@empresa.com.br'], assigneeId: 'ag-bruno', tags: ['wifi'],
    createdAgo: 1500, firstResponseAfter: 30, resolvedAfter: 300, csat: 5,
    messages: [['agente', 'Bruno Carvalho', 'Trocamos o ponto de acesso da sala. Pode confirmar se está estável?', 280]],
  },
  {
    n: 50, subject: 'Solicitação de novo ramal telefônico', description: 'Novo colaborador precisa de ramal e headset para atendimento.',
    status: 'fechado', priority: 'baixa', category: 'infraestrutura', impact: 'baixo', urgency: 'baixo',
    requester: ['Beatriz Cunha', 'beatriz.cunha@empresa.com.br'], assigneeId: 'ag-bruno', tags: ['telefonia'],
    createdAgo: 4300, firstResponseAfter: 120, resolvedAfter: 1800, csat: 4,
  },
  {
    n: 49, subject: 'Sistema financeiro lento no fechamento', description: 'Durante o fechamento mensal o sistema financeiro fica extremamente lento.',
    status: 'resolvido', priority: 'critica', category: 'financeiro', impact: 'alto', urgency: 'alto',
    requester: ['André Martins', 'andre.martins@empresa.com.br'], assigneeId: 'ag-carla', tags: ['performance'],
    createdAgo: 2900, firstResponseAfter: 15, resolvedAfter: 260, csat: 3,
  },
  {
    n: 48, subject: 'Instalação do pacote Office', description: 'Preciso do pacote Office instalado na nova estação de trabalho.',
    status: 'fechado', priority: 'baixa', category: 'sistemas', impact: 'baixo', urgency: 'medio',
    requester: ['Larissa Gomes', 'larissa.gomes@empresa.com.br'], assigneeId: 'ag-ana', tags: ['software'],
    createdAgo: 5800, firstResponseAfter: 90, resolvedAfter: 900, csat: 5,
  },
  {
    n: 47, subject: 'Bloqueio de acesso de ex-colaborador', description: 'Solicito o bloqueio imediato de todos os acessos do colaborador desligado hoje.',
    status: 'fechado', priority: 'alta', category: 'acessos', impact: 'medio', urgency: 'alto',
    requester: ['Renata Borges', 'renata.borges@empresa.com.br'], assigneeId: 'ag-diego', tags: ['offboarding'],
    createdAgo: 7200, firstResponseAfter: 10, resolvedAfter: 90, csat: 5,
  },
  {
    n: 46, subject: 'Monitor com listras na tela', description: 'O monitor apresenta listras verticais e dificulta a leitura.',
    status: 'resolvido', priority: 'baixa', category: 'hardware', impact: 'baixo', urgency: 'baixo',
    requester: ['Gustavo Lima', 'gustavo.lima@empresa.com.br'], assigneeId: 'ag-ana', tags: ['monitor'],
    createdAgo: 8600, firstResponseAfter: 200, resolvedAfter: 2000, csat: 4,
  },
  {
    n: 45, subject: 'Erro de permissão em pasta compartilhada', description: 'Não consigo salvar arquivos na pasta compartilhada do departamento comercial.',
    status: 'aguardando_cliente', priority: 'media', category: 'acessos', impact: 'medio', urgency: 'medio',
    requester: ['Sofia Teixeira', 'sofia.teixeira@empresa.com.br'], assigneeId: 'ag-diego', tags: ['permissão'],
    createdAgo: 420, firstResponseAfter: 50,
  },
  {
    n: 44, subject: 'Servidor de arquivos indisponível', description: 'O servidor de arquivos da unidade não responde e ninguém consegue acessar os documentos.',
    status: 'aberto', priority: 'critica', category: 'infraestrutura', impact: 'alto', urgency: 'alto',
    requester: ['Marcelo Pinto', 'marcelo.pinto@empresa.com.br'], assigneeId: 'ag-bruno', tags: ['servidor', 'incidente'],
    createdAgo: 40,
  },
  {
    n: 43, subject: 'Cadastro de fornecedor no ERP', description: 'Preciso incluir um novo fornecedor no módulo de compras do ERP.',
    status: 'em_andamento', priority: 'baixa', category: 'sistemas', impact: 'baixo', urgency: 'baixo',
    requester: ['Patrícia Rocha', 'patricia.rocha@empresa.com.br'], assigneeId: 'ag-carla', tags: ['compras'],
    createdAgo: 900, firstResponseAfter: 180,
  },
];

export function formatProtocol(n: number, year = 2026): string {
  return `ATD-${year}-${String(n).padStart(4, '0')}`;
}

export function seedTickets(now = Date.now()): Ticket[] {
  return SEED.map((s) => {
    const created = now - s.createdAgo * MINUTE;
    const timeline: TimelineEntry[] = [
      {
        id: `${s.n}-0`,
        kind: 'solicitante',
        author: s.requester[0],
        body: s.description,
        createdAt: new Date(created).toISOString(),
      },
    ];
    (s.messages ?? []).forEach(([kind, author, body, after], i) => {
      timeline.push({
        id: `${s.n}-${i + 1}`,
        kind,
        author,
        body,
        createdAt: new Date(created + after * MINUTE).toISOString(),
      });
    });
    const last = timeline[timeline.length - 1];
    return {
      id: `t-${s.n}`,
      protocol: formatProtocol(s.n),
      subject: s.subject,
      description: s.description,
      status: s.status,
      priority: s.priority,
      category: s.category,
      impact: s.impact,
      urgency: s.urgency,
      requesterName: s.requester[0],
      requesterEmail: s.requester[1],
      assigneeId: s.assigneeId,
      tags: s.tags,
      createdAt: new Date(created).toISOString(),
      updatedAt: last.createdAt,
      slaDueAt: slaDeadline(created, s.priority).toISOString(),
      firstResponseAt: s.firstResponseAfter !== undefined ? new Date(created + s.firstResponseAfter * MINUTE).toISOString() : null,
      resolvedAt: s.resolvedAfter !== undefined ? new Date(created + s.resolvedAfter * MINUTE).toISOString() : null,
      csat: s.csat ?? null,
      timeline,
    };
  });
}

export const KB_ARTICLES: KbArticle[] = [
  {
    id: 'kb-1', slug: 'redefinir-senha-corporativa', title: 'Como redefinir a senha corporativa', category: 'acessos',
    summary: 'Passo a passo para recuperar o acesso quando a senha expira ou a conta é bloqueada.',
    keywords: ['senha', 'bloqueada', 'login', 'reset', 'acesso', 'e-mail'],
    steps: ['Acesse o portal de autoatendimento de senhas.', 'Informe seu usuário de rede e confirme o código enviado ao celular cadastrado.', 'Crie uma nova senha com pelo menos 12 caracteres, letras, números e símbolos.', 'Aguarde 2 minutos e faça login novamente.'],
    views: 1284, helpful: 312, notHelpful: 21,
  },
  {
    id: 'kb-2', slug: 'configurar-vpn', title: 'Configurar e conectar a VPN corporativa', category: 'infraestrutura',
    summary: 'Instale o cliente VPN e resolva as falhas de conexão mais comuns.',
    keywords: ['vpn', 'remoto', 'home office', 'conexão', 'rede'],
    steps: ['Baixe o cliente VPN na central de software.', 'Informe o servidor vpn.empresa.com.br.', 'Autentique com seu usuário de rede e o token de autenticação em dois fatores.', 'Se a conexão cair, reinicie o cliente e verifique sua internet.'],
    views: 967, helpful: 201, notHelpful: 34,
  },
  {
    id: 'kb-3', slug: 'impressora-offline', title: 'Impressora aparece como offline', category: 'hardware',
    summary: 'Verificações rápidas quando a impressora de rede não responde.',
    keywords: ['impressora', 'offline', 'toner', 'imprimir', 'fila'],
    steps: ['Confira se a impressora está ligada e com papel.', 'Cancele os documentos presos na fila de impressão.', 'Remova e adicione novamente a impressora nas configurações do sistema.', 'Se persistir, abra um chamado informando o número de patrimônio.'],
    views: 540, helpful: 120, notHelpful: 18,
  },
  {
    id: 'kb-4', slug: 'erro-emissao-nfe', title: 'Erro ao emitir NF-e no ERP', category: 'sistemas',
    summary: 'O que fazer quando o ERP não consegue se comunicar com a SEFAZ.',
    keywords: ['nfe', 'nota fiscal', 'erp', 'sefaz', 'emissão'],
    steps: ['Consulte o portal de disponibilidade da SEFAZ do seu estado.', 'Verifique se o certificado digital da empresa está válido.', 'Tente reenviar a nota após 15 minutos.', 'Se o erro continuar, abra um chamado com o print da mensagem.'],
    views: 433, helpful: 88, notHelpful: 9,
  },
  {
    id: 'kb-5', slug: 'autenticacao-dois-fatores', title: 'Ativar autenticação em dois fatores (MFA)', category: 'acessos',
    summary: 'Proteja sua conta com o segundo fator de autenticação.',
    keywords: ['mfa', 'dois fatores', 'token', 'segurança', 'autenticação'],
    steps: ['Instale o aplicativo autenticador no celular.', 'Acesse as configurações de segurança da sua conta.', 'Escaneie o QR Code exibido.', 'Digite o código de 6 dígitos para confirmar.'],
    views: 612, helpful: 150, notHelpful: 12,
  },
  {
    id: 'kb-6', slug: 'wifi-instavel', title: 'Wi-Fi lento ou instável no escritório', category: 'infraestrutura',
    summary: 'Dicas para melhorar a conexão sem fio.',
    keywords: ['wifi', 'wi-fi', 'lento', 'internet', 'videoconferência'],
    steps: ['Esqueça a rede e conecte novamente.', 'Prefira a rede corporativa 5 GHz.', 'Aproxime-se do ponto de acesso mais próximo.', 'Se várias pessoas forem afetadas, abra um chamado de infraestrutura.'],
    views: 388, helpful: 70, notHelpful: 15,
  },
  {
    id: 'kb-7', slug: 'segunda-via-boleto', title: 'Emitir segunda via de boleto de fornecedor', category: 'financeiro',
    summary: 'Como localizar e reemitir boletos no módulo financeiro.',
    keywords: ['boleto', 'segunda via', 'pagamento', 'fornecedor', 'financeiro'],
    steps: ['Acesse o módulo Financeiro > Contas a Pagar.', 'Pesquise pelo fornecedor ou número do documento.', 'Clique em "Reemitir boleto" e baixe o PDF.', 'Encaminhe o boleto ao responsável pelo pagamento.'],
    views: 276, helpful: 64, notHelpful: 6,
  },
  {
    id: 'kb-8', slug: 'notebook-nao-liga', title: 'Notebook não liga ou fica com tela preta', category: 'hardware',
    summary: 'Checklist antes de enviar o equipamento para manutenção.',
    keywords: ['notebook', 'não liga', 'tela preta', 'atualização', 'bateria'],
    steps: ['Conecte o carregador e aguarde 5 minutos.', 'Faça um reset: segure o botão de ligar por 20 segundos.', 'Tente ligar novamente.', 'Se não resolver, abra um chamado e solicite um equipamento reserva.'],
    views: 319, helpful: 77, notHelpful: 11,
  },
  {
    id: 'kb-9', slug: 'relatorio-financeiro-divergente', title: 'Relatórios financeiros com valores divergentes', category: 'financeiro',
    summary: 'Confira filtros e período antes de reportar divergências.',
    keywords: ['relatório', 'divergência', 'extrato', 'conciliação'],
    steps: ['Confira o período e a filial selecionados nos filtros.', 'Verifique se há lançamentos pendentes de conciliação.', 'Exporte o relatório em planilha e compare com o extrato.', 'Persistindo a diferença, abra um chamado anexando os dois arquivos.'],
    views: 142, helpful: 30, notHelpful: 4,
  },
  {
    id: 'kb-10', slug: 'instalar-office', title: 'Instalar o pacote Office pelo portal de software', category: 'sistemas',
    summary: 'Instalação self-service dos aplicativos corporativos.',
    keywords: ['office', 'instalar', 'software', 'excel', 'word'],
    steps: ['Abra o portal de software corporativo.', 'Procure por "Microsoft 365".', 'Clique em Instalar e aguarde a conclusão.', 'Entre com sua conta corporativa ao abrir o aplicativo.'],
    views: 455, helpful: 101, notHelpful: 7,
  },
];

// Tipos das respostas da API usadas pelos fronts (contrato: docs/etapa3-api.md).
// Dinheiro sempre em CENTAVOS (campos terminados em "Centavos"); datas em
// ISO 8601 UTC (string). Mantidos à mão: se uma rota mudar no backend,
// mude aqui no mesmo commit.

// ------------------------------------------------------------ comuns
export type Papel = 'SUPERADMIN' | 'ADMIN' | 'ESCOLA' | 'OPERADOR';
export type Dia = 'SEG' | 'TER' | 'QUA' | 'QUI' | 'SEX' | 'SAB' | 'DOM';
export const DIAS: readonly Dia[] = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB', 'DOM'];

export interface Pagina<T> {
  itens: T[];
  proximoCursor: string | null;
}

export type MotivoRecusa =
  | 'CONTA_INATIVA'
  | 'CARTEIRINHA_BLOQUEADA'
  | 'DIA_NAO_PERMITIDO'
  | 'ITEM_BLOQUEADO'
  | 'LIMITE_DIARIO'
  | 'LIMITE_SEMANAL'
  | 'LIMITE_MENSAL'
  | 'SALDO_INSUFICIENTE';

export type StatusCarteirinha = 'ATIVA' | 'BLOQUEADA';
export type StatusPedido = 'CONFIRMADO' | 'RECUSADO' | 'ESTORNADO';
export type ModoIdentificacao = 'CARTEIRINHA' | 'PIN' | 'MANUAL';

// ------------------------------------------------------------ autenticação
export interface UsuarioLogado {
  id: number;
  nome: string;
  papel: Papel;
  escola: { id: number; nome: string } | null;
}
/** POST /auth/equipe/login (modo cookie: sem refreshToken). */
export interface RespostaLoginEquipe {
  accessToken: string;
  usuario: UsuarioLogado;
}
export interface RespostaLoginResponsavel {
  accessToken: string;
  responsavel: { id: number; nome: string; emailVerificado: boolean };
}

/** Para onde cada papel vai depois do login (etapa6 §3). */
export const AREA_DO_PAPEL: Record<Papel, string> = {
  OPERADOR: '/caixa',
  ADMIN: '/painel/cantina',
  ESCOLA: '/painel/escola',
  SUPERADMIN: '/painel/plataforma',
};

// ------------------------------------------------------------ caixa
export interface ProdutoCaixa {
  id: number;
  nome: string;
  precoCentavos: number;
  /** null = não controla estoque (nunca esgota). */
  estoqueDisponivel: number | null;
  estoqueMinimo: number | null;
}
export interface CatalogoCaixa {
  categorias: { id: number; nome: string; produtos: ProdutoCaixa[] }[];
}
/** POST /caixa/identificar. NUNCA traz saldo. */
export interface AlunoIdentificado {
  aluno: { id: number; nome: string; turma: string | null };
  carteirinha: { status: StatusCarteirinha | null };
  contaAtiva: boolean;
}
export interface AlunoBuscaCaixa {
  id: number;
  nome: string;
  turma: string | null;
  aceitaPin: boolean;
}
export interface ItemPedido {
  produtoId: number;
  nome: string;
  quantidade: number;
  precoUnitarioCentavos: number;
  subtotalCentavos: number;
}
/** POST /caixa/pedidos (201). A recusa vem como ErroApi COMPRA_RECUSADA (422). */
export interface PedidoAprovado {
  pedido: { id: number; status: 'CONFIRMADO' | 'ESTORNADO'; totalCentavos: number; itens: ItemPedido[] };
}
/** detalhes do erro 422 COMPRA_RECUSADA */
export interface DetalhesRecusa {
  motivo: MotivoRecusa;
  pedidoId: number;
  produtoIds?: number[];
}
/** detalhes do erro 409 ESTOQUE_INSUFICIENTE */
export interface DetalhesFaltaEstoque {
  itens: { produtoId: number; disponivel: number }[];
}
export interface PedidoDeHoje {
  id: number;
  criadoEm: string;
  aluno: { id: number; primeiroNome: string; turma: string | null };
  totalCentavos: number;
  status: StatusPedido;
  motivoRecusa: MotivoRecusa | null;
  modoIdentificacao: ModoIdentificacao;
}
export interface ItemEstoque {
  id: number;
  nome: string;
  estoqueAtual: number;
  estoqueMinimo: number | null;
  abaixoDoMinimo: boolean;
}

// ------------------------------------------------------------ extrato (painel e app)
export type TipoExtrato = 'DEPOSITO' | 'COMPRA' | 'ESTORNO' | 'REEMBOLSO' | 'AJUSTE' | 'RECUSADA';
export interface LinhaExtrato {
  id: string;
  tipo: TipoExtrato;
  valorCentavos: number;
  /** null nas compras recusadas (não mexem no saldo). */
  saldoAposCentavos: number | null;
  descricao: string | null;
  motivoRecusa: MotivoRecusa | null;
  pedidoId: number | null;
  depositoId: number | null;
  itens: { nome: string; quantidade: number }[];
  criadoEm: string;
}

// ------------------------------------------------------------ app dos pais
export interface Filho {
  id: number;
  nome: string;
  status: 'ATIVO' | 'INATIVO' | 'ENCERRADO';
  escola: { id: number; nome: string };
  turma: string | null;
  saldoCentavos: number;
  carteirinha: { status: StatusCarteirinha | null };
  temFoto: boolean;
}
export interface Regras {
  limiteDiarioCentavos: number | null;
  limiteSemanalCentavos: number | null;
  limiteMensalCentavos: number | null;
  diasPermitidos: Dia[];
  alertaSaldoBaixoCentavos: number | null;
  permiteSemCarteirinha: boolean;
}
export interface RegrasDetalhadas extends Regras {
  temPin: boolean;
  pinBloqueadoAte: string | null;
  ultimaAlteracao: { por: string; em: string; oQue: 'REGRAS' | 'BLOQUEIOS' } | null;
}
export interface DetalheFilho extends Filho {
  regras: RegrasDetalhadas;
  bloqueios: { categoriaIds: number[]; produtoIds: number[] };
  outrosResponsaveis: { nome: string }[];
}
export type StatusDeposito = 'PENDENTE' | 'APROVADO' | 'CANCELADO' | 'REJEITADO' | 'DEVOLVIDO';
export interface Deposito {
  id: number;
  alunoId: number;
  status: StatusDeposito;
  valorCentavos: number;
  /** Só enquanto o Pix está aberto. */
  pixCopiaCola: string | null;
  expiraEm: string | null;
  aprovadoEm: string | null;
  criadoEm: string;
  recebedor?: string;
}
export type TipoNotificacao =
  | 'COMPRA'
  | 'COMPRA_SEM_CARTEIRINHA'
  | 'COMPRA_RECUSADA'
  | 'SALDO_BAIXO'
  | 'DEPOSITO_CONFIRMADO'
  | 'CARTEIRINHA'
  | 'REGRAS_ALTERADAS'
  | 'ESTORNO';
export interface Notificacao {
  id: number;
  alunoId: number | null;
  tipo: TipoNotificacao;
  titulo: string;
  corpo: string;
  dados: Record<string, unknown> | null;
  lida: boolean;
  criadoEm: string;
}

// ------------------------------------------------------------ painel (Cantina e Diretoria)
export type StatusAluno = 'ATIVO' | 'INATIVO' | 'ENCERRADO';
export type Pendencia = 'SEM_CARTEIRINHA' | 'SEM_FOTO' | 'SEM_RESPONSAVEL' | 'CONVITE_VENCIDO' | 'CONVITE_NAO_ENVIADO';

/** GET /admin/escola */
export interface DadosEscola {
  id: number;
  nome: string;
  slug: string;
  timezone: string;
  depositoMinCentavos: number;
  depositoMaxCentavos: number;
  mercadoPagoConectado: boolean;
}

/** GET /admin/resumo (início da Cantina) */
export interface AlertaCantina {
  tipo: 'MP_DESCONECTADO' | 'MP_EXPIRANDO' | 'DEPOSITO_DEVOLVIDO' | 'DEPOSITO_VALOR_DIVERGENTE' | 'RECONCILIACAO' | 'ENCERRADO_COM_SALDO';
  mensagem: string;
  quantidade?: number;
}
export interface ResumoCantina {
  data: string;
  vendas: { totalCentavos: number; pedidos: number; ticketMedioCentavos: number };
  depositos: { totalCentavos: number; quantidade: number };
  recusasPorMotivo: { motivo: MotivoRecusa; quantidade: number }[];
  estoqueBaixo: ItemEstoque[];
  alertas: AlertaCantina[];
}

/** GET /admin/pendencias (início da Diretoria) */
export interface PendenciasEscola {
  alunosAtivos: number;
  semCarteirinha: number;
  semFoto: number;
  semResponsavel: number;
  convitesVencidos: number;
  convitesNaoEnviados: number;
}

export interface Turma {
  id: number;
  nome: string;
  anoLetivo: number;
  ativo: boolean;
  qtdAlunos: number;
}

/** GET /admin/alunos (uma linha da lista) */
export interface AlunoNaLista {
  id: number;
  nome: string;
  matricula: string;
  turma: { id: number; nome: string } | null;
  status: StatusAluno;
  temFoto: boolean;
  /** null = sem carteirinha viva */
  carteirinha: StatusCarteirinha | null;
  saldoCentavos: number;
  qtdResponsaveis: number;
  qtdConvitesPendentes: number;
  /** Convites vencidos ainda não reenviados nem revogados. */
  qtdConvitesVencidos: number;
}

export type StatusConvite = 'PENDENTE' | 'VENCIDO' | 'USADO' | 'REVOGADO';
export interface ConviteResponsavel {
  id: number;
  email: string;
  expiraEm: string;
  enviadoEm: string | null;
  status: StatusConvite;
}

/** GET /admin/alunos/:id. A Cantina recebe só a base (sem e-mails dos pais nem regras). */
export interface FichaAlunoBase {
  aluno: {
    id: number;
    nome: string;
    matricula: string;
    turma: { id: number; nome: string } | null;
    status: StatusAluno;
    temFoto: boolean;
    criadoEm: string;
    encerradoEm: string | null;
  };
  saldoCentavos: number;
  carteirinha: { id: number; status: StatusCarteirinha; emitidaEm: string } | null;
}
export interface FichaAlunoEscola extends FichaAlunoBase {
  regras: Regras & { temPin: boolean };
  bloqueios: { categorias: { id: number; nome: string }[]; produtos: { id: number; nome: string }[] };
  responsaveis: { id: number; nome: string; email: string; vinculadoEm: string }[];
  convites: ConviteResponsavel[];
}

/** POST /admin/alunos/:id/carteirinhas e /admin/turmas/:id/carteirinhas (o QR só existe nesta resposta). */
export interface CarteirinhaParaImprimir {
  alunoId: number;
  nome: string;
  turma: string | null;
  temFoto: boolean;
  qrConteudo: string;
}

// ------------------------------------------------------------ painel da Cantina (6B)

/** GET /admin/pedidos (uma linha) */
export interface PedidoNaLista {
  id: number;
  status: StatusPedido;
  motivoRecusa: MotivoRecusa | null;
  modoIdentificacao: ModoIdentificacao;
  totalCentavos: number;
  /** Na venda MANUAL, é quando a venda aconteceu. */
  criadoEm: string;
  aluno: { id: number; nome: string; turma: string | null };
  operador: { id: number; nome: string };
}
/** GET /admin/pedidos/:id */
export interface DetalhePedido extends PedidoNaLista {
  itens: ItemPedido[];
  observacao: string | null;
  ocorridoEm: string | null;
  estorno: { em: string; motivo: string | null; por: { id: number | null; nome: string | null } } | null;
}

/** GET /admin/categorias */
export interface CategoriaAdmin {
  id: number;
  nome: string;
  ativo: boolean;
  qtdProdutosAtivos: number;
}
/** GET /admin/produtos */
export interface ProdutoAdmin {
  id: number;
  nome: string;
  categoria: { id: number; nome: string };
  precoCentavos: number;
  ativo: boolean;
  controlaEstoque: boolean;
  /** null = não controla estoque */
  estoqueAtual: number | null;
  estoqueMinimo: number | null;
}

export type TipoMovimentoEstoque = 'ENTRADA' | 'PERDA' | 'AJUSTE' | 'VENDA' | 'ESTORNO';
/** GET /estoque/movimentos */
export interface MovimentoEstoque {
  id: number;
  produto: { id: number; nome: string };
  tipo: TipoMovimentoEstoque;
  /** Com sinal: + entrou, - saiu. */
  quantidade: number;
  estoqueApos: number;
  pedidoId: number | null;
  motivo: string | null;
  usuario: { id: number; nome: string } | null;
  criadoEm: string;
}

export type PapelEquipe = 'ADMIN' | 'OPERADOR' | 'ESCOLA';
/** GET /admin/usuarios */
export interface MembroEquipe {
  id: number;
  nome: string;
  email: string;
  papel: PapelEquipe;
  ativo: boolean;
  ultimoLoginEm: string | null;
}

export type AgrupamentoVendas = 'dia' | 'produto' | 'categoria' | 'operador';
/** GET /admin/relatorios/vendas */
export interface RelatorioVendas {
  de: string;
  ate: string;
  agrupar: AgrupamentoVendas;
  totais: { totalCentavos: number; pedidos: number; ticketMedioCentavos: number };
  /** quantidade: pedidos (dia/operador) ou unidades vendidas (produto/categoria). */
  linhas: { chave: string | number; rotulo: string; totalCentavos: number; quantidade: number }[];
}
/** GET /admin/relatorios/depositos */
export interface RelatorioDepositos {
  de: string;
  ate: string;
  totais: { brutoCentavos: number; taxaCentavos: number; liquidoCentavos: number; quantidade: number };
  devolvidos: { quantidade: number; centavos: number };
  linhas: { data: string; brutoCentavos: number; taxaCentavos: number; liquidoCentavos: number; quantidade: number }[];
}
/** GET /admin/relatorios/saldos */
export interface RelatorioSaldos {
  totalCentavos: number;
  contasComSaldo: number;
  maiorSaldoCentavos: number;
}

/** GET /admin/mercadopago/status */
export interface StatusMercadoPago {
  conectado: boolean;
  /** false = a plataforma ainda não tem as credenciais do app do Mercado Pago. */
  configurado: boolean;
  mpUserId?: string;
  conectadoEm?: string;
  tokenExpiraEm?: string;
  expirando?: boolean;
}

export type FormaReembolso = 'PIX' | 'TRANSFERENCIA' | 'DINHEIRO';

// ------------------------------------------------------------ Diretoria e Plataforma (6C)

/** POST /admin/alunos/importar?simular=true (e detalhes do 422 IMPORTACAO_COM_ERROS) */
export interface RelatorioImportacao {
  totalLinhas: number;
  validos: number;
  /** linha = linha do arquivo (o cabeçalho é a 1), como a secretaria vê no Excel. */
  erros: { linha: number; campo: string; mensagem: string }[];
  /** Turmas do ano letivo atual que não existem e serão criadas. */
  turmasNovas: string[];
}
/** POST /admin/alunos/importar (de verdade) */
export interface ResultadoImportacao {
  importados: number;
  turmasCriadas: string[];
  convitesCriados: number;
}

/** GET /plataforma/escolas */
export interface EscolaPlataforma {
  id: number;
  nome: string;
  slug: string;
  timezone: string;
  depositoMinCentavos: number;
  depositoMaxCentavos: number;
  ativo: boolean;
  criadoEm: string;
  /** Usuários ATIVOS de cada perfil (0 = falta convidar). */
  equipe: { admin: number; escola: number };
}

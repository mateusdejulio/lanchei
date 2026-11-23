// Rótulos do painel num lugar só (e testáveis): motivos de recusa, tipos do
// extrato, situação da carteirinha e dos responsáveis.
import {
  formatarCentavos,
  TEXTOS_RECUSA,
  type AlunoNaLista,
  type FormaReembolso,
  type ModoIdentificacao,
  type PapelEquipe,
  type StatusPedido,
  type TipoMovimentoEstoque,
  type LinhaExtrato,
  type MotivoRecusa,
  type StatusAluno,
  type StatusCarteirinha,
  type TipoExtrato,
} from '@lanchei/shared';

/** Nome curto do motivo (gráfico "Recusas de hoje por motivo"). */
export const ROTULO_MOTIVO: Record<MotivoRecusa, string> = {
  SALDO_INSUFICIENTE: 'Saldo insuficiente',
  LIMITE_DIARIO: 'Limite diário',
  LIMITE_SEMANAL: 'Limite semanal',
  LIMITE_MENSAL: 'Limite mensal',
  ITEM_BLOQUEADO: 'Item bloqueado',
  DIA_NAO_PERMITIDO: 'Dia não permitido',
  CARTEIRINHA_BLOQUEADA: 'Carteirinha bloqueada',
  CONTA_INATIVA: 'Conta inativa',
};

export const ROTULO_TIPO_EXTRATO: Record<TipoExtrato, string> = {
  COMPRA: 'Compra',
  DEPOSITO: 'Depósito',
  ESTORNO: 'Estorno',
  AJUSTE: 'Ajuste',
  REEMBOLSO: 'Reembolso',
  RECUSADA: 'Recusada',
};

/** Opções do filtro "Tipo" do histórico (o valor vazio = tudo). */
export const FILTRO_TIPO_EXTRATO: { valor: TipoExtrato | ''; rotulo: string }[] = [
  { valor: '', rotulo: 'Tudo' },
  { valor: 'COMPRA', rotulo: 'Compras' },
  { valor: 'DEPOSITO', rotulo: 'Depósitos' },
  { valor: 'ESTORNO', rotulo: 'Estornos' },
  { valor: 'AJUSTE', rotulo: 'Ajustes' },
  { valor: 'REEMBOLSO', rotulo: 'Reembolso' },
  { valor: 'RECUSADA', rotulo: 'Compras recusadas' },
];

export const ROTULO_STATUS_ALUNO: Record<StatusAluno, string> = { ATIVO: 'Ativo', INATIVO: 'Inativo', ENCERRADO: 'Encerrado' };

/** Selo da carteirinha (lista e ficha). null = o aluno está sem carteirinha viva. */
export function seloCarteirinha(status: StatusCarteirinha | null): { texto: string; tom: 'ok' | 'aviso' | 'erro' } {
  if (status === 'ATIVA') return { texto: 'Ativa', tom: 'ok' };
  if (status === 'BLOQUEADA') return { texto: 'Bloqueada pelos pais', tom: 'erro' };
  return { texto: 'Sem carteirinha', tom: 'aviso' };
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** "2 vinculados", "1 vinculado · 1 convite", "1 convite pendente", "Convite vencido", "Nenhum". */
export function textoResponsaveis(
  a: Pick<AlunoNaLista, 'qtdResponsaveis' | 'qtdConvitesPendentes' | 'qtdConvitesVencidos'>,
): { texto: string; falta: boolean } {
  const partes: string[] = [];
  if (a.qtdResponsaveis > 0) partes.push(plural(a.qtdResponsaveis, 'vinculado', 'vinculados'));
  if (a.qtdConvitesPendentes > 0) {
    partes.push(a.qtdResponsaveis > 0 ? plural(a.qtdConvitesPendentes, 'convite', 'convites') : plural(a.qtdConvitesPendentes, 'convite pendente', 'convites pendentes'));
  }
  if (partes.length === 0) return { texto: a.qtdConvitesVencidos > 0 ? 'Convite vencido' : 'Nenhum', falta: true };
  return { texto: partes.join(' · '), falta: a.qtdResponsaveis === 0 };
}

/** Valor com sinal, como no extrato: "− R$ 18,00", "+ R$ 50,00". Recusada: "—" (nada foi cobrado). */
export function valorDoExtrato(tipo: TipoExtrato, centavos: number): string {
  if (tipo === 'RECUSADA') return '—';
  const sinal = centavos < 0 ? '−' : '+';
  return `${sinal} ${formatarCentavos(Math.abs(centavos))}`;
}

/** "quinta-feira, 5 de novembro" → "Quinta-feira, 5 de novembro" */
export const maiusculaInicial = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Cor do selo de cada tipo no extrato (canvas: compra cinza, depósito verde, recusada vermelha, estorno azul). */
export const TOM_TIPO_EXTRATO: Record<TipoExtrato, 'ok' | 'aviso' | 'erro' | 'neutro' | 'info'> = {
  COMPRA: 'neutro',
  DEPOSITO: 'ok',
  RECUSADA: 'erro',
  ESTORNO: 'info',
  REEMBOLSO: 'info',
  AJUSTE: 'aviso',
};

/**
 * Coluna "Descrição" do extrato. Compra: os itens ("1x Coxinha, 1x Água");
 * recusada: o motivo + "nada cobrado" (é o que os pais perguntam).
 */
export function descricaoDoExtrato(l: Pick<LinhaExtrato, 'tipo' | 'descricao' | 'itens' | 'motivoRecusa'>): string {
  const itens = l.itens.map((i) => `${i.quantidade}x ${i.nome}`).join(', ');
  if (l.tipo === 'RECUSADA') {
    const motivo = l.motivoRecusa ? TEXTOS_RECUSA[l.motivoRecusa].titulo : 'Compra recusada';
    return `${motivo} · nada cobrado`;
  }
  if (l.tipo === 'COMPRA') return itens || l.descricao || 'Compra';
  if (l.tipo === 'DEPOSITO') return l.descricao || 'Pix pelo app';
  return l.descricao || ROTULO_TIPO_EXTRATO[l.tipo];
}

// ------------------------------------------------------------ Cantina (6B)

export const ROTULO_STATUS_PEDIDO: Record<StatusPedido, string> = { CONFIRMADO: 'Aprovado', RECUSADO: 'Recusado', ESTORNADO: 'Estornado' };
export const TOM_STATUS_PEDIDO: Record<StatusPedido, 'ok' | 'erro' | 'info'> = { CONFIRMADO: 'ok', RECUSADO: 'erro', ESTORNADO: 'info' };

export const ROTULO_MODO: Record<ModoIdentificacao, string> = { CARTEIRINHA: 'Carteirinha', PIN: 'Sem carteirinha (PIN)', MANUAL: 'Venda manual' };

export const ROTULO_PAPEL: Record<PapelEquipe, string> = { ADMIN: 'Administrador', OPERADOR: 'Operador de caixa', ESCOLA: 'Diretoria' };

export const ROTULO_MOVIMENTO: Record<TipoMovimentoEstoque, string> = {
  ENTRADA: 'Entrada',
  VENDA: 'Venda',
  ESTORNO: 'Estorno',
  PERDA: 'Perda',
  AJUSTE: 'Contagem',
};

export const ROTULO_FORMA_REEMBOLSO: Record<FormaReembolso, string> = { PIX: 'Pix', TRANSFERENCIA: 'Transferência', DINHEIRO: 'Dinheiro' };

/** "+12", "−3": quantidade de um movimento de estoque com sinal. */
export const quantidadeComSinal = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/**
 * Mensagem da volta do OAuth do Mercado Pago (?mp=erro&motivo=CODIGO).
 * Os códigos vêm da API (mercadopago.rotas.ts); o que não estiver aqui cai na genérica.
 */
export function mensagemRetornoMp(motivo: string | null): string {
  switch (motivo) {
    case 'AUTORIZACAO_NEGADA':
      return 'A conexão foi cancelada na tela do Mercado Pago. Nada mudou.';
    case 'MP_STATE_INVALIDO':
      return 'O link de conexão expirou (vale 10 minutos). Clique em "Conectar" de novo.';
    case 'MP_CONTA_EM_USO':
      return 'Esta conta do Mercado Pago já está conectada a outra escola. Use a conta da cantina desta escola.';
    case 'GATEWAY_INDISPONIVEL':
      return 'O Mercado Pago não respondeu. Tente de novo em alguns minutos.';
    default:
      return 'Não foi possível conectar a conta do Mercado Pago. Tente de novo; se continuar, fale com o suporte do Lanchei.';
  }
}

// Dados do servidor no painel, via TanStack Query. As chaves começam com
// 'admin' para invalidar tudo do painel de uma vez quando preciso.
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  FUSO_PADRAO,
  type AlunoNaLista,
  type CategoriaAdmin,
  type DetalhePedido,
  type ItemEstoque,
  type MembroEquipe,
  type MovimentoEstoque,
  type PedidoNaLista,
  type ProdutoAdmin,
  type StatusMercadoPago,
  type StatusPedido,
  type DadosEscola,
  type FichaAlunoBase,
  type FichaAlunoEscola,
  type LinhaExtrato,
  type Pagina,
  type PendenciasEscola,
  type ResumoCantina,
  type TipoExtrato,
  type Turma,
} from '@lanchei/shared';
import { api } from '../compartilhado/api';

export const chavesPainel = {
  escola: ['admin', 'escola'] as const,
  resumo: ['admin', 'resumo'] as const,
  pendencias: ['admin', 'pendencias'] as const,
  turmas: ['admin', 'turmas'] as const,
  alunos: ['admin', 'alunos'] as const,
  ficha: (id: number) => ['admin', 'ficha', id] as const,
  extrato: (id: number) => ['admin', 'extrato', id] as const,
};

/** Dados da escola (nome, fuso). Mudam raramente: 10 minutos de cache. */
export const useEscola = () =>
  useQuery({ queryKey: chavesPainel.escola, queryFn: () => api.get<{ escola: DadosEscola }>('/v1/admin/escola'), staleTime: 600_000 });

/** Fuso da escola para mostrar datas e horas (o do aparelho pode ser outro). */
export const useFuso = () => useEscola().data?.escola.timezone ?? FUSO_PADRAO;

/** Início da Cantina: os números de hoje. Recarrega a cada minuto enquanto a tela está aberta. */
export const useResumo = () =>
  useQuery({ queryKey: chavesPainel.resumo, queryFn: () => api.get<ResumoCantina>('/v1/admin/resumo'), refetchInterval: 60_000 });

export const usePendencias = () =>
  useQuery({ queryKey: chavesPainel.pendencias, queryFn: () => api.get<PendenciasEscola>('/v1/admin/pendencias') });

export const useTurmas = () =>
  useQuery({ queryKey: chavesPainel.turmas, queryFn: () => api.get<{ itens: Turma[] }>('/v1/admin/turmas'), staleTime: 60_000 });

export interface FiltrosAlunos {
  busca?: string | undefined;
  turmaId?: number | undefined;
  status?: string | undefined;
  pendencia?: string | undefined;
}

/** Lista de alunos paginada por cursor ("Carregar mais"). */
export const useAlunos = (f: FiltrosAlunos, habilitado = true) =>
  useInfiniteQuery({
    enabled: habilitado,
    queryKey: [...chavesPainel.alunos, f],
    queryFn: ({ pageParam, signal }) =>
      api.get<Pagina<AlunoNaLista>>('/v1/admin/alunos', { query: { ...f, cursor: pageParam, limite: 50 }, signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (ultima) => ultima.proximoCursor ?? undefined,
  });

export const useFichaEscola = (id: number) =>
  useQuery({ queryKey: chavesPainel.ficha(id), queryFn: () => api.get<FichaAlunoEscola>(`/v1/admin/alunos/${id}`) });

export const useFichaCantina = (id: number) =>
  useQuery({ queryKey: chavesPainel.ficha(id), queryFn: () => api.get<FichaAlunoBase>(`/v1/admin/alunos/${id}`) });

export interface FiltrosExtrato {
  de: string;
  ate: string;
  tipo?: TipoExtrato | undefined;
}

/**
 * Histórico do aluno. CADA abertura gera auditoria HISTORICO_VISUALIZAR no
 * servidor (dados de menores). Por isso nada de recarregar sozinho (ao voltar
 * para a aba do navegador, por exemplo): só quando a pessoa muda o filtro.
 */
export const useExtrato = (alunoId: number, f: FiltrosExtrato) =>
  useInfiniteQuery({
    queryKey: [...chavesPainel.extrato(alunoId), f],
    queryFn: ({ pageParam, signal }) =>
      api.get<Pagina<LinhaExtrato>>(`/v1/admin/alunos/${alunoId}/extrato`, { query: { ...f, cursor: pageParam, limite: 50 }, signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (ultima) => ultima.proximoCursor ?? undefined,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

// ------------------------------------------------------------ Cantina (6B)

export const chavesCantina = {
  pedidos: ['admin', 'pedidos'] as const,
  pedido: (id: number) => ['admin', 'pedido', id] as const,
  categorias: ['admin', 'categorias'] as const,
  produtos: ['admin', 'produtos'] as const,
  equipe: ['admin', 'equipe'] as const,
  movimentos: ['admin', 'movimentos'] as const,
  relatorio: ['admin', 'relatorio'] as const,
  mercadoPago: ['admin', 'mercadopago'] as const,
};

export interface FiltrosPedidos {
  de?: string | undefined;
  ate?: string | undefined;
  status?: StatusPedido | undefined;
  alunoId?: number | undefined;
  operadorId?: number | undefined;
}

export const usePedidos = (f: FiltrosPedidos) =>
  useInfiniteQuery({
    queryKey: [...chavesCantina.pedidos, f],
    queryFn: ({ pageParam, signal }) =>
      api.get<Pagina<PedidoNaLista>>('/v1/admin/pedidos', { query: { ...f, cursor: pageParam, limite: 50 }, signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (ultima) => ultima.proximoCursor ?? undefined,
  });

export const usePedido = (id: number | null) =>
  useQuery({
    queryKey: chavesCantina.pedido(id ?? 0),
    queryFn: () => api.get<{ pedido: DetalhePedido }>(`/v1/admin/pedidos/${id}`),
    enabled: id !== null,
  });

export const useCategorias = () =>
  useQuery({ queryKey: chavesCantina.categorias, queryFn: () => api.get<{ itens: CategoriaAdmin[] }>('/v1/admin/categorias') });

/** Todos os produtos (ativos e inativos); a tela filtra. */
export const useProdutos = () =>
  useQuery({ queryKey: chavesCantina.produtos, queryFn: () => api.get<{ itens: ProdutoAdmin[] }>('/v1/admin/produtos') });

export const useEquipe = () =>
  useQuery({ queryKey: chavesCantina.equipe, queryFn: () => api.get<{ itens: MembroEquipe[] }>('/v1/admin/usuarios') });

/** Estoque atual (mesma rota do caixa; o ADMIN também tem acesso). */
export const useEstoquePainel = () => useQuery({ queryKey: ['estoque'], queryFn: () => api.get<{ itens: ItemEstoque[] }>('/v1/estoque') });

export const useMovimentos = (produtoId: number | undefined) =>
  useInfiniteQuery({
    queryKey: [...chavesCantina.movimentos, produtoId ?? 'todos'],
    queryFn: ({ pageParam, signal }) =>
      api.get<Pagina<MovimentoEstoque>>('/v1/estoque/movimentos', { query: { produtoId, cursor: pageParam, limite: 50 }, signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (ultima) => ultima.proximoCursor ?? undefined,
  });

export const useStatusMercadoPago = () =>
  useQuery({ queryKey: chavesCantina.mercadoPago, queryFn: () => api.get<StatusMercadoPago>('/v1/admin/mercadopago/status') });

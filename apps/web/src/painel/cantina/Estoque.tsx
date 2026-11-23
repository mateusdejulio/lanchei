// Estoque da Cantina (etapa6 §4.4): a mesma lógica da tela do caixa
// (os que estão acabando no topo; entrada, perda e contagem) + o histórico
// de movimentos, que é o "livro" imutável do estoque: cada venda, estorno,
// entrada, perda e contagem, com quem fez e o estoque depois.
import { useState } from 'react';
import { Link } from 'react-router';
import { formatarData, formatarHora, type ItemEstoque, type MovimentoEstoque } from '@lanchei/shared';
import { useEstoquePainel, useFuso, useMovimentos } from '../consultas';
import { ModalMovimentoEstoque, type TipoLancamento } from '../compartilhado/ModalMovimentoEstoque';
import { quantidadeComSinal, ROTULO_MOVIMENTO } from '../textos';
import { CabecalhoPagina, Carregando, cx, MensagemErro, Selo } from '../ui';

export function EstoqueCantina() {
  const estoque = useEstoquePainel();
  const [acao, setAcao] = useState<{ produto: ItemEstoque; tipo: TipoLancamento } | null>(null);
  const [produtoHistorico, setProdutoHistorico] = useState('');
  const itens = estoque.data?.itens ?? [];

  return (
    <>
      <CabecalhoPagina titulo="Estoque" />

      {estoque.isError && <MensagemErro erro={estoque.error} />}
      {estoque.isLoading && <Carregando />}
      {estoque.data && itens.length === 0 && (
        <p className="m-0 text-[15px] text-texto-2">
          Nenhum produto controla estoque. Ligue o controle no cadastro do produto, em{' '}
          <Link to="/painel/cantina/produtos" className={cx.link}>
            Produtos
          </Link>
          .
        </p>
      )}

      {itens.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {itens.map((p) => (
            <li key={p.id} className={`${cx.cartao} flex flex-wrap items-center gap-3 px-4 py-3 ${p.abaixoDoMinimo ? 'border-aviso-texto' : ''}`}>
              <div className="flex min-w-0 flex-[1_1_200px] flex-col">
                <span className="text-[17px] font-extrabold">{p.nome}</span>
                <span className={`text-sm font-semibold ${p.abaixoDoMinimo ? 'text-aviso-texto' : 'text-texto-3'}`}>
                  {p.estoqueAtual === 0 ? 'Esgotado' : `${p.estoqueAtual} un.`}
                  {p.abaixoDoMinimo && p.estoqueAtual > 0 && ' · acabando'}
                  {p.estoqueMinimo !== null && <span className="text-texto-3"> (mínimo {p.estoqueMinimo})</span>}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {(['ENTRADA', 'PERDA', 'AJUSTE'] as TipoLancamento[]).map((tipo) => (
                  <button
                    key={tipo}
                    type="button"
                    onClick={() => setAcao({ produto: p, tipo })}
                    className={tipo === 'ENTRADA' ? `${cx.botaoLinha} border-0 bg-texto text-white` : cx.botaoLinha}
                  >
                    {tipo === 'ENTRADA' ? 'Entrada' : tipo === 'PERDA' ? 'Perda' : 'Contagem'}
                  </button>
                ))}
                <button type="button" onClick={() => setProdutoHistorico(String(p.id))} className={cx.botaoLinha} aria-label={`Histórico de ${p.nome}`}>
                  Histórico
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <section className="flex flex-col gap-3" aria-labelledby="titulo-historico">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="titulo-historico" className="m-0 text-xl font-extrabold">
            Histórico de movimentos
          </h2>
          <label className={`${cx.rotulo} flex-[1_1_200px] sm:flex-[0_1_260px]`}>
            Produto
            <select value={produtoHistorico} onChange={(e) => setProdutoHistorico(e.target.value)} className={cx.campo}>
              <option value="">Todos</option>
              {itens.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </label>
        </div>
        <HistoricoMovimentos produtoId={produtoHistorico ? Number(produtoHistorico) : undefined} />
      </section>

      {acao && <ModalMovimentoEstoque produto={acao.produto} tipo={acao.tipo} aoFechar={() => setAcao(null)} />}
    </>
  );
}

function tomDoMovimento(m: MovimentoEstoque): 'ok' | 'erro' | 'neutro' | 'info' | 'aviso' {
  if (m.tipo === 'ENTRADA') return 'ok';
  if (m.tipo === 'PERDA') return 'erro';
  if (m.tipo === 'AJUSTE') return 'aviso';
  if (m.tipo === 'ESTORNO') return 'info';
  return 'neutro';
}

/** Detalhe da linha: o motivo, ou o pedido da venda/estorno. */
const detalhe = (m: MovimentoEstoque) => m.motivo ?? (m.pedidoId ? `Pedido nº ${m.pedidoId}` : '');

function HistoricoMovimentos({ produtoId }: { produtoId: number | undefined }) {
  const fuso = useFuso();
  const movimentos = useMovimentos(produtoId);
  const lista = movimentos.data?.pages.flatMap((p) => p.itens) ?? [];
  const dataHora = (d: string) => `${formatarData(d, fuso).slice(0, 5)} ${formatarHora(d, fuso)}`;

  return (
    <>
      {movimentos.isError && <MensagemErro erro={movimentos.error} />}
      {movimentos.isLoading && <Carregando />}
      {movimentos.data && lista.length === 0 && <p className="m-0 text-[15px] text-texto-3">Nenhum movimento ainda.</p>}
      {lista.length > 0 && (
        <>
          <div className={`${cx.cartao} hidden overflow-x-auto sm:block`}>
            <table className="w-full min-w-[720px] border-collapse text-[15px]">
              <thead>
                <tr className="text-left text-[13px] text-texto-3">
                  <th className="px-4 py-3 font-bold">Data</th>
                  <th className="px-4 py-3 font-bold">Produto</th>
                  <th className="px-4 py-3 font-bold">Tipo</th>
                  <th className="px-4 py-3 text-right font-bold">Qtd.</th>
                  <th className="px-4 py-3 text-right font-bold">Ficou</th>
                  <th className="px-4 py-3 font-bold">Quem · detalhe</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((m) => (
                  <tr key={m.id} className="border-t border-neutro">
                    <td className="whitespace-nowrap px-4 py-2.5">{dataHora(m.criadoEm)}</td>
                    <td className="px-4 py-2.5 font-semibold">{m.produto.nome}</td>
                    <td className="px-4 py-2.5">
                      <Selo tom={tomDoMovimento(m)}>{ROTULO_MOVIMENTO[m.tipo]}</Selo>
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold">{quantidadeComSinal(m.quantidade)}</td>
                    <td className="px-4 py-2.5 text-right">{m.estoqueApos}</td>
                    <td className="px-4 py-2.5 text-texto-2">
                      {m.usuario?.nome ?? '—'}
                      {detalhe(m) && <span className="text-texto-3"> · {detalhe(m)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="m-0 flex list-none flex-col gap-2 p-0 sm:hidden">
            {lista.map((m) => (
              <li key={m.id} className={`${cx.cartao} flex flex-col gap-1 p-3`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[15px] font-bold">{m.produto.nome}</span>
                  <span className="shrink-0 text-[15px] font-bold">
                    {quantidadeComSinal(m.quantidade)} → {m.estoqueApos}
                  </span>
                </div>
                <span className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-texto-3">
                  <Selo tom={tomDoMovimento(m)}>{ROTULO_MOVIMENTO[m.tipo]}</Selo>
                  {dataHora(m.criadoEm)} · {m.usuario?.nome ?? '—'}
                  {detalhe(m) && ` · ${detalhe(m)}`}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {movimentos.hasNextPage && (
        <button type="button" onClick={() => void movimentos.fetchNextPage()} disabled={movimentos.isFetchingNextPage} className={`${cx.botaoSecundario} self-center`}>
          {movimentos.isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
        </button>
      )}
    </>
  );
}


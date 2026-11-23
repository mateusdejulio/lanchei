// Vendas da Cantina (etapa6 §4.2): pedidos com filtros (período, status,
// aluno, operador), paginados por cursor. Tocar num pedido abre o detalhe
// (itens, operador, modo, motivo da recusa) com o botão "Estornar", que no
// painel vale para pedidos de QUALQUER data (o caixa só estorna os do dia).
//
// Os filtros ficam na URL, como na lista de alunos da Diretoria: o "voltar"
// do navegador funciona e dá para mandar o link de uma busca para alguém.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { formatarCentavos, formatarData, formatarHora, hojeISO, TEXTOS_RECUSA, type PedidoNaLista, type StatusPedido } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { Modal } from '../../compartilhado/ui/Modal';
import { chavesCantina, chavesPainel, useEquipe, useFuso, usePedido, usePedidos } from '../consultas';
import { SeletorAluno } from '../compartilhado/SeletorAluno';
import { ROTULO_MODO, ROTULO_STATUS_PEDIDO, TOM_STATUS_PEDIDO } from '../textos';
import { CabecalhoPagina, Carregando, cx, MensagemErro, MensagemOk, Selo } from '../ui';
import { ModalVendaManual } from './VendaManual';

const MOTIVOS_ESTORNO = ['Item errado', 'Cobrado em dobro', 'Aluno desistiu', 'Contestação dos pais'];

export function VendasCantina() {
  const fuso = useFuso();
  const hoje = hojeISO(fuso);
  const [params, setParams] = useSearchParams();
  const de = params.get('de') ?? hoje;
  const ate = params.get('ate') ?? hoje;
  const status = (params.get('status') ?? '') as StatusPedido | '';
  const operadorId = params.get('operadorId') ?? '';
  const alunoId = params.get('alunoId') ?? '';
  // O nome do aluno filtrado vai junto na URL só para mostrar no "chip" (não é enviado à API).
  const alunoNome = params.get('aluno') ?? '';

  const [escolhendoAluno, setEscolhendoAluno] = useState(false);
  const [aberto, setAberto] = useState<number | null>(null);
  const [vendaManual, setVendaManual] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  function mudar(valores: Record<string, string>) {
    setParams(
      (atual) => {
        const p = new URLSearchParams(atual);
        for (const [k, v] of Object.entries(valores)) {
          if (v) p.set(k, v);
          else p.delete(k);
        }
        return p;
      },
      { replace: true },
    );
  }

  const equipe = useEquipe();
  const pedidos = usePedidos({
    de,
    ate,
    status: status || undefined,
    operadorId: operadorId ? Number(operadorId) : undefined,
    alunoId: alunoId ? Number(alunoId) : undefined,
  });
  const lista = pedidos.data?.pages.flatMap((p) => p.itens) ?? [];
  const dataHora = (d: string) => `${formatarData(d, fuso).slice(0, 5)} ${formatarHora(d, fuso)}`;

  return (
    <>
      <CabecalhoPagina
        titulo="Vendas"
        direita={
          <button type="button" onClick={() => setVendaManual(true)} className={`${cx.botaoPrimario} grow sm:grow-0`}>
            Nova venda manual
          </button>
        }
      />
      {aviso && <MensagemOk>{aviso}</MensagemOk>}

      <div className="flex flex-wrap items-end gap-2.5">
        <label className={`${cx.rotulo} flex-[1_1_150px] sm:flex-[0_1_170px]`}>
          De
          <input type="date" value={de} max={ate} onChange={(e) => mudar({ de: e.target.value })} className={cx.campo} />
        </label>
        <label className={`${cx.rotulo} flex-[1_1_150px] sm:flex-[0_1_170px]`}>
          Até
          <input type="date" value={ate} min={de} max={hoje} onChange={(e) => mudar({ ate: e.target.value })} className={cx.campo} />
        </label>
        <label className={`${cx.rotulo} flex-[1_1_150px] sm:flex-[0_1_170px]`}>
          Situação
          <select value={status} onChange={(e) => mudar({ status: e.target.value })} className={cx.campo}>
            <option value="">Todas</option>
            <option value="CONFIRMADO">Aprovadas</option>
            <option value="RECUSADO">Recusadas</option>
            <option value="ESTORNADO">Estornadas</option>
          </select>
        </label>
        <label className={`${cx.rotulo} flex-[1_1_180px] sm:flex-[0_1_220px]`}>
          Operador
          <select value={operadorId} onChange={(e) => mudar({ operadorId: e.target.value })} className={cx.campo}>
            <option value="">Todos</option>
            {equipe.data?.itens.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome}
                {u.ativo ? '' : ' (desativado)'}
              </option>
            ))}
          </select>
        </label>
        {alunoId ? (
          <span className="flex h-11 items-center gap-1 rounded-full bg-texto pr-1 pl-4 text-sm font-bold text-white">
            Aluno: {alunoNome || `#${alunoId}`}
            <button type="button" aria-label="Tirar o filtro de aluno" onClick={() => mudar({ alunoId: '', aluno: '' })} className="flex size-9 items-center justify-center rounded-full text-lg">
              ×
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setEscolhendoAluno(true)} className={cx.botaoSecundario}>
            Filtrar por aluno
          </button>
        )}
      </div>

      {pedidos.isError && <MensagemErro erro={pedidos.error} />}
      {pedidos.isLoading && <Carregando />}
      {pedidos.data && lista.length === 0 && <p className="m-0 py-4 text-[15px] text-texto-3">Nenhuma venda com esses filtros.</p>}

      {lista.length > 0 && (
        <>
          <div className={`${cx.cartao} hidden overflow-x-auto sm:block`}>
            <table className="w-full min-w-[760px] border-collapse text-[15px]">
              <thead>
                <tr className="text-left text-[13px] text-texto-3">
                  <th className="px-4 py-3 font-bold">Data</th>
                  <th className="px-4 py-3 font-bold">Aluno</th>
                  <th className="px-4 py-3 font-bold">Operador</th>
                  <th className="px-4 py-3 font-bold">Situação</th>
                  <th className="px-4 py-3 text-right font-bold">Total</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((p) => (
                  <tr key={p.id} className={`border-t border-neutro ${p.status === 'CONFIRMADO' ? '' : 'text-texto-3'}`}>
                    <td className="whitespace-nowrap px-4 py-2.5">{dataHora(p.criadoEm)}</td>
                    <td className="px-4 py-2.5">
                      <button type="button" onClick={() => setAberto(p.id)} className="text-left font-bold text-texto hover:underline">
                        {p.aluno.nome}
                      </button>
                      <span className="block text-[13px] font-semibold text-texto-3">
                        {p.aluno.turma ?? 'Sem turma'}
                        {p.modoIdentificacao !== 'CARTEIRINHA' && ` · ${ROTULO_MODO[p.modoIdentificacao]}`}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-texto-2">{p.operador.nome}</td>
                    <td className="px-4 py-2.5">
                      <SeloPedido pedido={p} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-bold">{p.status === 'RECUSADO' ? '—' : formatarCentavos(p.totalCentavos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="m-0 flex list-none flex-col gap-2 p-0 sm:hidden">
            {lista.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => setAberto(p.id)} className={`${cx.cartao} flex w-full flex-col gap-1.5 p-3 text-left`}>
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="truncate text-[15px] font-bold">{p.aluno.nome}</span>
                    <span className="shrink-0 text-[15px] font-bold">{p.status === 'RECUSADO' ? '—' : formatarCentavos(p.totalCentavos)}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-texto-3">
                    <SeloPedido pedido={p} />
                    {dataHora(p.criadoEm)} · {p.operador.nome}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {pedidos.hasNextPage && (
        <button type="button" onClick={() => void pedidos.fetchNextPage()} disabled={pedidos.isFetchingNextPage} className={`${cx.botaoSecundario} self-center`}>
          {pedidos.isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
        </button>
      )}

      {escolhendoAluno && (
        <SeletorAluno titulo="Filtrar vendas por aluno" aoEscolher={(a) => mudar({ alunoId: String(a.id), aluno: a.nome })} aoFechar={() => setEscolhendoAluno(false)} />
      )}
      {aberto !== null && <DetalhePedidoModal id={aberto} aoFechar={() => setAberto(null)} aoEstornar={(m) => setAviso(m)} />}
      {vendaManual && (
        <ModalVendaManual
          aoFechar={() => setVendaManual(false)}
          aoLancar={(total, aluno) => setAviso(`Venda manual de ${formatarCentavos(total)} lançada para ${aluno}.`)}
        />
      )}
    </>
  );
}

function SeloPedido({ pedido: p }: { pedido: PedidoNaLista }) {
  if (p.status === 'RECUSADO' && p.motivoRecusa) return <Selo tom="erro">Recusado · {TEXTOS_RECUSA[p.motivoRecusa].titulo.toLowerCase()}</Selo>;
  return <Selo tom={TOM_STATUS_PEDIDO[p.status]}>{ROTULO_STATUS_PEDIDO[p.status]}</Selo>;
}

function DetalhePedidoModal({ id, aoFechar, aoEstornar }: { id: number; aoFechar: () => void; aoEstornar: (mensagem: string) => void }) {
  const fuso = useFuso();
  const consulta = usePedido(id);
  const [estornando, setEstornando] = useState(false);
  const p = consulta.data?.pedido;
  const quando = (d: string) => `${formatarData(d, fuso)} às ${formatarHora(d, fuso)}`;

  if (estornando && p) {
    return <ModalEstorno pedido={p} aoFechar={() => setEstornando(false)} aoConcluir={(m) => (aoEstornar(m), aoFechar())} />;
  }

  return (
    <Modal aberto aoFechar={aoFechar} rotulo={`Pedido ${id}`} className="w-[560px]">
      <div className="flex max-h-[calc(100vh-32px)] flex-col gap-4 overflow-y-auto p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 className="m-0 text-xl font-extrabold">Pedido nº {id}</h2>
          {p && <SeloPedido pedido={p} />}
        </div>
        {consulta.isLoading && <Carregando />}
        {consulta.isError && <MensagemErro erro={consulta.error} />}
        {p && (
          <>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[15px]">
              <dt className="font-semibold text-texto-3">Aluno</dt>
              <dd className="m-0">
                <Link to={`/painel/cantina/alunos/${p.aluno.id}`} className={`${cx.link} no-underline`}>
                  {p.aluno.nome}
                </Link>{' '}
                <span className="text-texto-3">· {p.aluno.turma ?? 'Sem turma'}</span>
              </dd>
              <dt className="font-semibold text-texto-3">Quando</dt>
              <dd className="m-0">{quando(p.criadoEm)}</dd>
              <dt className="font-semibold text-texto-3">Operador</dt>
              <dd className="m-0">{p.operador.nome}</dd>
              <dt className="font-semibold text-texto-3">Como</dt>
              <dd className="m-0">{ROTULO_MODO[p.modoIdentificacao]}</dd>
              {p.observacao && (
                <>
                  <dt className="font-semibold text-texto-3">Observação</dt>
                  <dd className="m-0">{p.observacao}</dd>
                </>
              )}
            </dl>

            {p.status === 'RECUSADO' && p.motivoRecusa && (
              <p className="m-0 rounded-xl bg-erro-suave px-4 py-2.5 text-[15px] font-semibold text-erro-texto">
                {TEXTOS_RECUSA[p.motivoRecusa].titulo}. Nada foi cobrado.
              </p>
            )}

            <table className="w-full border-collapse text-[15px]">
              <thead>
                <tr className="text-left text-[13px] text-texto-3">
                  <th className="py-2 font-bold">Item</th>
                  <th className="py-2 text-right font-bold">Qtd.</th>
                  <th className="py-2 text-right font-bold">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {p.itens.map((i) => (
                  <tr key={i.produtoId} className="border-t border-neutro">
                    <td className="py-2">
                      {i.nome} <span className="text-texto-3">· {formatarCentavos(i.precoUnitarioCentavos)}</span>
                    </td>
                    <td className="py-2 text-right">{i.quantidade}</td>
                    <td className="py-2 text-right font-semibold">{formatarCentavos(i.subtotalCentavos)}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-texto">
                  <td className="py-2 font-extrabold" colSpan={2}>
                    Total
                  </td>
                  <td className="py-2 text-right font-extrabold">{formatarCentavos(p.totalCentavos)}</td>
                </tr>
              </tbody>
            </table>

            {p.estorno && (
              <p className="m-0 rounded-xl bg-diretoria-suave px-4 py-2.5 text-[15px] font-semibold text-diretoria-escuro">
                Estornado em {quando(p.estorno.em)}
                {p.estorno.por.nome && ` por ${p.estorno.por.nome}`}
                {p.estorno.motivo && `: ${p.estorno.motivo}`}. O valor voltou para o saldo do aluno.
              </p>
            )}
          </>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
            Fechar
          </button>
          {p?.status === 'CONFIRMADO' && (
            <button type="button" onClick={() => setEstornando(true)} className={cx.botaoPerigo}>
              Estornar
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

function ModalEstorno({ pedido, aoFechar, aoConcluir }: { pedido: PedidoNaLista; aoFechar: () => void; aoConcluir: (mensagem: string) => void }) {
  const qc = useQueryClient();
  const [motivo, setMotivo] = useState('');
  // Desligado por padrão, como no caixa: lanche comido não volta para a prateleira.
  const [devolverEstoque, setDevolverEstoque] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const valido = motivo.trim().length >= 3;

  const estornar = async () => {
    setEnviando(true);
    setErro(null);
    try {
      await api.post(`/v1/admin/pedidos/${pedido.id}/estorno`, { motivo: motivo.trim(), devolverEstoque });
      // Mudou: o pedido, a lista, o resumo de hoje, o saldo/extrato do aluno e (talvez) o estoque.
      void qc.invalidateQueries({ queryKey: chavesCantina.pedidos });
      void qc.invalidateQueries({ queryKey: chavesCantina.pedido(pedido.id) });
      void qc.invalidateQueries({ queryKey: chavesPainel.resumo });
      void qc.invalidateQueries({ queryKey: chavesPainel.ficha(pedido.aluno.id) });
      void qc.invalidateQueries({ queryKey: chavesPainel.extrato(pedido.aluno.id) });
      void qc.invalidateQueries({ queryKey: ['estoque'] });
      aoConcluir(`Pedido nº ${pedido.id} estornado: ${formatarCentavos(pedido.totalCentavos)} voltaram para o saldo de ${pedido.aluno.nome}.`);
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  };

  return (
    <Modal aberto aoFechar={aoFechar} rotulo="Estornar pedido" className="w-[500px]">
      <form
        className="flex flex-col gap-4 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (valido) void estornar();
        }}
      >
        <h2 className="m-0 text-xl font-extrabold">Estornar pedido nº {pedido.id}?</h2>
        <p className="m-0 text-[15px] leading-snug text-texto-2">
          {formatarCentavos(pedido.totalCentavos)} voltam para o saldo de <strong>{pedido.aluno.nome}</strong>, e os responsáveis são avisados no app.
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Motivos comuns">
          {MOTIVOS_ESTORNO.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={motivo === m}
              onClick={() => setMotivo(m)}
              className={`h-10 rounded-full px-3.5 text-sm font-bold ${motivo === m ? 'bg-texto text-white' : 'border border-borda-2 bg-superficie'}`}
            >
              {m}
            </button>
          ))}
        </div>
        <label className={cx.rotulo}>
          Motivo (obrigatório)
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} placeholder="Ex.: cobrado em dobro" className={cx.campo} />
        </label>
        <label className="flex min-h-11 items-center gap-3 text-[15px] font-semibold">
          <input type="checkbox" checked={devolverEstoque} onChange={(e) => setDevolverEstoque(e.target.checked)} className="size-5 accent-texto" />
          Os itens voltaram para a prateleira (devolver ao estoque)
        </label>
        {erro !== null && <MensagemErro erro={erro} />}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
            Voltar
          </button>
          <button type="submit" disabled={!valido || enviando} className={cx.botaoPerigo}>
            {enviando ? 'Estornando…' : 'Estornar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

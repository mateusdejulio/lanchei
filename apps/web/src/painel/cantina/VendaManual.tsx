// "Nova venda manual" (etapa6 §4.2; contingência): a internet caiu, a venda
// aconteceu no papel, e a Cantina lança depois. A API valida só saldo e
// estoque (a venda já aconteceu fisicamente; limites e bloqueios dos pais não
// se aplicam) e marca o pedido como MANUAL. Observação obrigatória.
//
// Idempotency-Key: se a conexão cair DEPOIS de a API gravar, a pessoa clica
// de novo e a API devolve o mesmo pedido, sem cobrar duas vezes. Mas se ela
// MUDAR a venda (outro item, outro aluno), é outra venda: chave nova.
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  dataHoraLocalISO,
  dataHoraNaEscolaParaISO,
  formatarCentavos,
  type AlunoNaLista,
  type ProdutoAdmin,
} from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { Modal } from '../../compartilhado/ui/Modal';
import { chavesCantina, chavesPainel, useFuso, useProdutos } from '../consultas';
import { SeletorAluno } from '../compartilhado/SeletorAluno';
import { Carregando, cx, MensagemErro } from '../ui';

/** Até quantos dias depois a API aceita lançar (vendaManual.servico.ts). */
export const MAX_DIAS_VENDA_MANUAL = 60;

export interface ItemManual {
  produtoId: number;
  quantidade: number;
}

/** Total pelo preço ATUAL de cada produto (é o que a API vai cobrar). */
export function totalDaVendaManual(itens: ItemManual[], produtos: Pick<ProdutoAdmin, 'id' | 'precoCentavos'>[]): number {
  return itens.reduce((s, i) => s + (produtos.find((p) => p.id === i.produtoId)?.precoCentavos ?? 0) * i.quantidade, 0);
}

/** Soma a quantidade se o produto já está na lista (máx. 50 por item, como na API). */
export function adicionarItem(itens: ItemManual[], produtoId: number, quantidade: number): ItemManual[] {
  const existente = itens.find((i) => i.produtoId === produtoId);
  if (!existente) return [...itens, { produtoId, quantidade: Math.min(50, quantidade) }];
  return itens.map((i) => (i.produtoId === produtoId ? { ...i, quantidade: Math.min(50, i.quantidade + quantidade) } : i));
}

/**
 * Mesma venda → mesma chave; venda diferente → chave nova.
 * `assinatura` é o corpo da requisição em texto (aluno, itens, data, observação).
 */
export function chaveDaVenda(anterior: { assinatura: string; chave: string } | null, assinatura: string, novaChave: () => string) {
  return anterior && anterior.assinatura === assinatura ? anterior : { assinatura, chave: novaChave() };
}

export function ModalVendaManual({ aoFechar, aoLancar }: { aoFechar: () => void; aoLancar: (totalCentavos: number, aluno: string) => void }) {
  const qc = useQueryClient();
  const fuso = useFuso();
  const produtos = useProdutos();
  const ativos = (produtos.data?.itens ?? []).filter((p) => p.ativo);

  const agora = new Date();
  const maxData = dataHoraLocalISO(agora, fuso);
  const minData = dataHoraLocalISO(new Date(agora.getTime() - MAX_DIAS_VENDA_MANUAL * 86_400_000), fuso);

  const [aluno, setAluno] = useState<AlunoNaLista | null>(null);
  const [escolhendo, setEscolhendo] = useState(false);
  const [itens, setItens] = useState<ItemManual[]>([]);
  const [produtoId, setProdutoId] = useState('');
  const [qtd, setQtd] = useState('1');
  const [quando, setQuando] = useState(maxData);
  const [observacao, setObservacao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const chave = useRef<{ assinatura: string; chave: string } | null>(null);

  const total = totalDaVendaManual(itens, ativos);
  const ocorridoEm = dataHoraNaEscolaParaISO(quando, fuso);
  const valido = aluno !== null && itens.length > 0 && ocorridoEm !== null && observacao.trim().length >= 3;
  const nomeProduto = (id: number) => ativos.find((p) => p.id === id)?.nome ?? `Produto ${id}`;

  const lancar = async () => {
    if (!valido || !aluno || !ocorridoEm) return;
    const corpo = { alunoId: aluno.id, itens, ocorridoEm, observacao: observacao.trim() };
    chave.current = chaveDaVenda(chave.current, JSON.stringify(corpo), () => crypto.randomUUID());
    setEnviando(true);
    setErro(null);
    try {
      await api.post('/v1/admin/vendas-manuais', corpo, { idempotencyKey: chave.current.chave });
      void qc.invalidateQueries({ queryKey: chavesCantina.pedidos });
      void qc.invalidateQueries({ queryKey: chavesCantina.produtos });
      void qc.invalidateQueries({ queryKey: chavesPainel.resumo });
      void qc.invalidateQueries({ queryKey: chavesPainel.alunos });
      void qc.invalidateQueries({ queryKey: chavesPainel.ficha(aluno.id) });
      void qc.invalidateQueries({ queryKey: chavesPainel.extrato(aluno.id) });
      void qc.invalidateQueries({ queryKey: ['estoque'] });
      aoLancar(total, aluno.nome);
      aoFechar();
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  };

  return (
    <>
      <Modal aberto={!escolhendo} aoFechar={aoFechar} rotulo="Nova venda manual" className="w-[600px]">
        <form
          className="flex max-h-[calc(100vh-32px)] flex-col gap-4 overflow-y-auto p-6"
          onSubmit={(e) => {
            e.preventDefault();
            void lancar();
          }}
        >
          <div>
            <h2 className="m-0 text-xl font-extrabold">Nova venda manual</h2>
            <p className="m-0 mt-1 text-[15px] leading-snug text-texto-2">
              Para registrar uma venda que aconteceu sem sistema (internet fora, por exemplo). Confere só o saldo e o estoque.
            </p>
          </div>

          <div className={cx.rotulo}>
            Aluno
            {aluno ? (
              <div className="flex min-h-11 items-center gap-3 rounded-xl border border-borda-tracejada px-3.5 py-1.5">
                <span className="flex min-w-0 grow flex-col">
                  <span className="truncate text-[15px] font-bold text-texto">{aluno.nome}</span>
                  <span className="text-[13px] font-semibold text-texto-3">
                    {aluno.turma?.nome ?? 'Sem turma'} · saldo {formatarCentavos(aluno.saldoCentavos)}
                  </span>
                </span>
                <button type="button" onClick={() => setEscolhendo(true)} className={cx.botaoLinha}>
                  Trocar
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setEscolhendo(true)} className={cx.botaoSecundario}>
                Escolher aluno
              </button>
            )}
          </div>

          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-1 p-0 text-[13px] font-bold text-texto-2">Itens</legend>
            {produtos.isLoading && <Carregando />}
            {produtos.isError && <MensagemErro erro={produtos.error} />}
            {/* Celular: o produto ocupa a linha toda; quantidade e "Adicionar" embaixo. */}
            <div className="grid grid-cols-[64px_minmax(0,1fr)] gap-2 sm:grid-cols-[minmax(0,1fr)_64px_auto]">
              <select aria-label="Produto" value={produtoId} onChange={(e) => setProdutoId(e.target.value)} className={`${cx.campo} col-span-2 sm:col-span-1`}>
                <option value="">Escolha o produto…</option>
                {ativos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome} · {formatarCentavos(p.precoCentavos)}
                    {p.estoqueAtual !== null ? ` (${p.estoqueAtual} em estoque)` : ''}
                  </option>
                ))}
              </select>
              <input
                aria-label="Quantidade"
                inputMode="numeric"
                value={qtd}
                onChange={(e) => setQtd(e.target.value.replace(/\D/g, '').slice(0, 2))}
                className={`${cx.campo} px-2 text-center`}
              />
              <button
                type="button"
                disabled={!produtoId || !(Number(qtd) > 0)}
                onClick={() => {
                  setItens((x) => adicionarItem(x, Number(produtoId), Number(qtd)));
                  setProdutoId('');
                  setQtd('1');
                }}
                className={cx.botaoSecundario}
              >
                Adicionar
              </button>
            </div>
            {itens.length > 0 && (
              <ul className="m-0 flex list-none flex-col p-0">
                {itens.map((i) => (
                  <li key={i.produtoId} className="flex min-h-11 items-center gap-3 border-t border-neutro py-1">
                    <span className="grow text-[15px]">
                      {i.quantidade}x {nomeProduto(i.produtoId)}
                    </span>
                    <span className="text-[15px] font-semibold">
                      {formatarCentavos((ativos.find((p) => p.id === i.produtoId)?.precoCentavos ?? 0) * i.quantidade)}
                    </span>
                    <button
                      type="button"
                      aria-label={`Tirar ${nomeProduto(i.produtoId)}`}
                      onClick={() => setItens((x) => x.filter((y) => y.produtoId !== i.produtoId))}
                      className="flex size-11 items-center justify-center rounded-[10px] text-xl text-texto-3 hover:bg-neutro"
                    >
                      ×
                    </button>
                  </li>
                ))}
                <li className="flex items-center justify-between border-t-2 border-texto pt-2 text-[17px] font-extrabold">
                  <span>Total</span>
                  <span>{formatarCentavos(total)}</span>
                </li>
              </ul>
            )}
          </fieldset>

          <label className={cx.rotulo}>
            Quando aconteceu (horário da escola)
            <input type="datetime-local" value={quando} min={minData} max={maxData} onChange={(e) => setQuando(e.target.value)} className={cx.campo} />
          </label>
          <label className={cx.rotulo}>
            Observação (obrigatória)
            <input
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              maxLength={255}
              placeholder="Ex.: internet caiu no intervalo; anotado no caderno"
              className={cx.campo}
            />
          </label>

          {erro !== null && <MensagemErro erro={erro} />}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
              Cancelar
            </button>
            <button type="submit" disabled={!valido || enviando} className={cx.botaoPrimario}>
              {enviando ? 'Lançando…' : `Lançar ${formatarCentavos(total)}`}
            </button>
          </div>
        </form>
      </Modal>
      {escolhendo && (
        <SeletorAluno
          titulo="Venda manual para qual aluno?"
          mostrarSaldo
          bloquear={(a) => (a.status === 'ENCERRADO' ? 'conta encerrada' : null)}
          aoEscolher={setAluno}
          aoFechar={() => setEscolhendo(false)}
        />
      )}
    </>
  );
}

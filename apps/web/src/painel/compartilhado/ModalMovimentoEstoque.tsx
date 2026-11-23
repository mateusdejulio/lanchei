// Lançamento de estoque pelo painel: entrada, perda ou contagem (início da
// Cantina e tela de Estoque). Mesmo endpoint e mesma lógica do caixa
// (etapa5 §6.6): POST /estoque/movimentos. Na CONTAGEM a pessoa informa
// quantas unidades contou na prateleira e a API calcula a diferença.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ItemEstoque } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { Modal } from '../../compartilhado/ui/Modal';
import { cx, MensagemErro } from '../ui';

export type TipoLancamento = 'ENTRADA' | 'PERDA' | 'AJUSTE';

export const TITULO_LANCAMENTO: Record<TipoLancamento, string> = { ENTRADA: 'Lançar entrada', PERDA: 'Lançar perda', AJUSTE: 'Contagem' };
const PERGUNTA: Record<TipoLancamento, string> = {
  ENTRADA: 'Quantas unidades chegaram?',
  PERDA: 'Quantas unidades foram perdidas?',
  AJUSTE: 'Quantas unidades você contou na prateleira?',
};
const MOTIVOS_PERDA = ['Venceu', 'Estragou', 'Caiu/quebrou'];

/**
 * O que o lançamento faz com o estoque, para a pessoa conferir antes de salvar.
 * null = ainda não dá para dizer (quantidade vazia).
 */
export function previaDoEstoque(tipo: TipoLancamento, atual: number, quantidade: number | null): number | null {
  if (quantidade === null) return null;
  if (tipo === 'ENTRADA') return atual + quantidade;
  if (tipo === 'PERDA') return atual - quantidade;
  return quantidade;
}

export function ModalMovimentoEstoque({ produto, tipo, aoFechar }: { produto: ItemEstoque; tipo: TipoLancamento; aoFechar: () => void }) {
  const qc = useQueryClient();
  const [qtd, setQtd] = useState('');
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);

  const numero = qtd === '' ? null : Number(qtd);
  const depois = previaDoEstoque(tipo, produto.estoqueAtual, numero);
  // Entrada/perda precisam de quantidade > 0; contagem aceita 0 ("acabou"), mas exige motivo.
  const quantidadeOk = numero !== null && (tipo === 'AJUSTE' ? numero !== produto.estoqueAtual : numero > 0);
  const motivoOk = tipo !== 'AJUSTE' || motivo.trim().length >= 3;
  const valido = quantidadeOk && motivoOk && (depois ?? 0) >= 0;

  const salvar = async () => {
    if (!valido || numero === null) return;
    setEnviando(true);
    setErro(null);
    try {
      await api.post('/v1/estoque/movimentos', {
        produtoId: produto.id,
        tipo,
        quantidade: numero,
        ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
      });
      // O estoque aparece no resumo do início, nas telas de estoque/produtos e no caixa.
      void qc.invalidateQueries({ queryKey: ['admin'] });
      void qc.invalidateQueries({ queryKey: ['estoque'] });
      void qc.invalidateQueries({ queryKey: ['caixa'] });
      aoFechar();
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  };

  return (
    <Modal aberto aoFechar={aoFechar} rotulo={`${TITULO_LANCAMENTO[tipo]}: ${produto.nome}`} className="w-[460px]">
      <form
        className="flex flex-col gap-4 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          void salvar();
        }}
      >
        <h2 className="m-0 text-xl font-extrabold">
          {TITULO_LANCAMENTO[tipo]}: {produto.nome}
        </h2>
        <p className="m-0 text-[15px] text-texto-2">
          No sistema agora: <strong>{produto.estoqueAtual} un.</strong>
        </p>
        <label className={cx.rotulo}>
          {PERGUNTA[tipo]}
          <input
            autoFocus
            inputMode="numeric"
            pattern="[0-9]*"
            value={qtd}
            onChange={(e) => setQtd(e.target.value.replace(/\D/g, '').slice(0, 5))}
            className={cx.campo}
          />
        </label>
        {tipo === 'PERDA' && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Motivo da perda">
            {MOTIVOS_PERDA.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={motivo === m}
                onClick={() => setMotivo(motivo === m ? '' : m)}
                className={`h-10 rounded-full px-3.5 text-sm font-bold ${motivo === m ? 'bg-texto text-white' : 'border border-borda-2 bg-superficie'}`}
              >
                {m}
              </button>
            ))}
          </div>
        )}
        {tipo === 'AJUSTE' && (
          <label className={cx.rotulo}>
            Motivo (obrigatório)
            <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={255} placeholder="Ex.: contagem de sexta" className={cx.campo} />
          </label>
        )}
        {depois !== null && (
          <p className={`m-0 text-[15px] font-semibold ${depois < 0 ? 'text-recusado' : 'text-texto-2'}`}>
            {depois < 0
              ? `O sistema só tem ${produto.estoqueAtual} un. Para corrigir o número, use a Contagem.`
              : tipo === 'AJUSTE' && numero === produto.estoqueAtual
                ? 'É o mesmo número do sistema: nada a ajustar.'
                : `Depois do lançamento: ${depois} un.`}
          </p>
        )}
        {erro !== null && <MensagemErro erro={erro} />}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={!valido || enviando} className={cx.botaoPrimario}>
            {enviando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

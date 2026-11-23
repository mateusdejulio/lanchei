// "Lançar entrada" de estoque pelo painel (início da Cantina e, depois, a
// tela de Estoque). Mesmo endpoint do caixa: POST /estoque/movimentos ENTRADA.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ItemEstoque } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { Modal } from '../../compartilhado/ui/Modal';
import { cx, MensagemErro } from '../ui';

export function ModalEntradaEstoque({ produto, aoFechar }: { produto: ItemEstoque; aoFechar: () => void }) {
  const qc = useQueryClient();
  const [qtd, setQtd] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const numero = /^\d{1,5}$/.test(qtd) ? Number(qtd) : 0;

  const salvar = async () => {
    if (numero <= 0) return;
    setEnviando(true);
    setErro(null);
    try {
      await api.post('/v1/estoque/movimentos', { produtoId: produto.id, tipo: 'ENTRADA', quantidade: numero });
      // Estoque mudou: o resumo do início, a tela de estoque e o catálogo do caixa.
      void qc.invalidateQueries({ queryKey: ['admin'] });
      void qc.invalidateQueries({ queryKey: ['estoque'] });
      void qc.invalidateQueries({ queryKey: ['caixa'] });
      aoFechar();
    } catch (e) {
      setErro(e);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal aberto aoFechar={aoFechar} rotulo={`Lançar entrada: ${produto.nome}`} className="w-[440px]">
      <form
        className="flex flex-col gap-4 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          void salvar();
        }}
      >
        <h2 className="m-0 text-xl font-extrabold">Lançar entrada: {produto.nome}</h2>
        <p className="m-0 text-[15px] text-texto-2">
          No sistema agora: <strong>{produto.estoqueAtual} un.</strong>
        </p>
        <label className={cx.rotulo}>
          Quantas unidades chegaram?
          <input
            autoFocus
            inputMode="numeric"
            pattern="[0-9]*"
            value={qtd}
            onChange={(e) => setQtd(e.target.value.replace(/\D/g, '').slice(0, 5))}
            className={cx.campo}
          />
        </label>
        {erro !== null && <MensagemErro erro={erro} />}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={numero <= 0 || enviando} className={cx.botaoPrimario}>
            {enviando ? 'Salvando…' : 'Lançar entrada'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

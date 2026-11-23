// Escolher um aluno pelo nome ou matrícula (filtro de Vendas e venda manual).
// Usa a mesma lista do painel (GET /admin/alunos?busca=), que a Cantina
// também pode consultar. Mínimo de 2 letras para buscar.
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatarCentavos, type AlunoNaLista, type Pagina } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { Modal } from '../../compartilhado/ui/Modal';
import { ROTULO_STATUS_ALUNO } from '../textos';
import { Carregando, cx, MensagemErro, Selo } from '../ui';

interface Props {
  titulo: string;
  /** Mostrar o saldo de cada aluno (venda manual: a Cantina confere antes de lançar). */
  mostrarSaldo?: boolean;
  /** Alunos que não podem ser escolhidos aparecem desabilitados, com o motivo. */
  bloquear?: (a: AlunoNaLista) => string | null;
  aoEscolher: (a: AlunoNaLista) => void;
  aoFechar: () => void;
}

export function SeletorAluno({ titulo, mostrarSaldo = false, bloquear, aoEscolher, aoFechar }: Props) {
  const [texto, setTexto] = useState('');
  const [busca, setBusca] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setBusca(texto.trim()), 300);
    return () => clearTimeout(t);
  }, [texto]);

  const resultado = useQuery({
    queryKey: ['admin', 'seletor-aluno', busca],
    queryFn: ({ signal }) => api.get<Pagina<AlunoNaLista>>('/v1/admin/alunos', { query: { busca, limite: 20 }, signal }),
    enabled: busca.length >= 2,
  });
  const itens = resultado.data?.itens ?? [];

  return (
    <Modal aberto aoFechar={aoFechar} rotulo={titulo} className="w-[520px]">
      <div className="flex max-h-[calc(100vh-32px)] flex-col gap-4 p-6">
        <h2 className="m-0 text-xl font-extrabold">{titulo}</h2>
        <label className={cx.rotulo}>
          Nome ou matrícula
          <input autoFocus type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Digite pelo menos 2 letras" className={cx.campo} />
        </label>
        <div className="min-h-[120px] overflow-y-auto">
          {busca.length < 2 && <p className="m-0 text-[15px] text-texto-3">Comece a digitar para buscar.</p>}
          {resultado.isLoading && busca.length >= 2 && <Carregando texto="Buscando…" />}
          {resultado.isError && <MensagemErro erro={resultado.error} />}
          {resultado.data && itens.length === 0 && <p className="m-0 text-[15px] text-texto-3">Nenhum aluno encontrado.</p>}
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {itens.map((a) => {
              const motivo = bloquear?.(a) ?? null;
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    disabled={motivo !== null}
                    onClick={() => {
                      aoEscolher(a);
                      aoFechar();
                    }}
                    className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-borda bg-superficie px-3.5 py-2 text-left hover:bg-neutro disabled:opacity-50 disabled:hover:bg-superficie"
                  >
                    <span className="flex min-w-0 grow flex-col">
                      <span className="truncate text-[15px] font-bold">{a.nome}</span>
                      <span className="text-[13px] font-semibold text-texto-3">
                        {a.turma?.nome ?? 'Sem turma'} · {a.matricula}
                        {motivo && ` · ${motivo}`}
                      </span>
                    </span>
                    {a.status !== 'ATIVO' && <Selo tom="neutro">{ROTULO_STATUS_ALUNO[a.status]}</Selo>}
                    {mostrarSaldo && <span className="shrink-0 text-[15px] font-bold">{formatarCentavos(a.saldoCentavos)}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <button type="button" onClick={aoFechar} className={`${cx.botaoSecundario} self-end`}>
          Cancelar
        </button>
      </div>
    </Modal>
  );
}

// Turmas da Diretoria (etapa6 §5.4): lista por ano letivo; criar, renomear,
// desativar e a "virada de ano" (mover os alunos de uma turma para outra,
// em lote e numa transação só no servidor).
//
// Nada é apagado: turma desativada continua no histórico. A API não deixa
// desativar turma com alunos (eles ficariam numa turma "fantasma").
import { useState } from 'react';
import { Link } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { hojeISO, type Turma } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { Modal } from '../../compartilhado/ui/Modal';
import { chavesPainel, useAlunos, useFuso, useTurmas } from '../consultas';
import { CabecalhoPagina, Carregando, cx, MensagemErro, MensagemOk, Selo } from '../ui';

/** Anos que aparecem nos botões: os que têm turma + o atual, do mais novo para o mais velho. */
export function anosLetivos(turmas: Pick<Turma, 'anoLetivo'>[], anoAtual: number): number[] {
  return [...new Set([anoAtual, ...turmas.map((t) => t.anoLetivo)])].sort((a, b) => b - a);
}

/**
 * Turmas para onde dá para mover: ativas e diferentes da origem. As do ano
 * SEGUINTE vêm primeiro (é a virada de ano), depois as do mesmo ano, por nome.
 */
export function turmasDeDestino(turmas: Turma[], origem: Pick<Turma, 'id' | 'anoLetivo'>): Turma[] {
  const prioridade = (t: Turma) => (t.anoLetivo === origem.anoLetivo + 1 ? 0 : t.anoLetivo === origem.anoLetivo ? 1 : 2);
  return turmas
    .filter((t) => t.ativo && t.id !== origem.id)
    .sort((a, b) => prioridade(a) - prioridade(b) || b.anoLetivo - a.anoLetivo || a.nome.localeCompare(b.nome, 'pt-BR'));
}

const atualizar = (qc: ReturnType<typeof useQueryClient>) => {
  void qc.invalidateQueries({ queryKey: chavesPainel.turmas });
  void qc.invalidateQueries({ queryKey: chavesPainel.alunos });
};

export function TurmasEscola() {
  const fuso = useFuso();
  const anoAtual = Number(hojeISO(fuso).slice(0, 4));
  const turmas = useTurmas();
  const [ano, setAno] = useState<number | null>(null);
  const [modal, setModal] = useState<{ tipo: 'nova' } | { tipo: 'renomear' | 'mover'; turma: Turma } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const qc = useQueryClient();

  const todas = turmas.data?.itens ?? [];
  const anos = anosLetivos(todas, anoAtual);
  const anoVisivel = ano ?? anoAtual;
  const lista = todas.filter((t) => t.anoLetivo === anoVisivel);

  const alternarAtiva = async (t: Turma) => {
    setErro(null);
    try {
      await api.patch(`/v1/admin/turmas/${t.id}`, { ativo: !t.ativo });
      atualizar(qc);
      setAviso(t.ativo ? `Turma ${t.nome} desativada.` : `Turma ${t.nome} reativada.`);
    } catch (e) {
      setErro(e);
    }
  };

  return (
    <>
      <CabecalhoPagina
        titulo="Turmas"
        direita={
          <button type="button" onClick={() => setModal({ tipo: 'nova' })} className={`${cx.botaoPrimario} grow sm:grow-0`}>
            Nova turma
          </button>
        }
      />
      {aviso && <MensagemOk>{aviso}</MensagemOk>}
      {erro !== null && <MensagemErro erro={erro} />}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Ano letivo">
        {anos.map((a) => (
          <button
            key={a}
            type="button"
            aria-pressed={a === anoVisivel}
            onClick={() => setAno(a)}
            className={`h-10 rounded-full px-3.5 text-sm font-bold ${a === anoVisivel ? 'bg-texto text-white' : 'border border-borda-2 bg-superficie'}`}
          >
            {a}
          </button>
        ))}
      </div>

      {turmas.isLoading && <Carregando />}
      {turmas.isError && <MensagemErro erro={turmas.error} />}
      {turmas.data && lista.length === 0 && (
        <p className="m-0 text-[15px] text-texto-2">
          Nenhuma turma em {anoVisivel}. Crie em "Nova turma" ou importe a planilha de alunos (as turmas da planilha são criadas sozinhas).
        </p>
      )}

      {lista.length > 0 && (
        <ul className={`${cx.cartao} m-0 flex list-none flex-col p-0`}>
          {lista.map((t, i) => (
            <li key={t.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${i > 0 ? 'border-t border-neutro' : ''} ${t.ativo ? '' : 'text-texto-3'}`}>
              <span className="flex min-w-0 flex-[1_1_180px] flex-col">
                <span className="text-[17px] font-extrabold">{t.nome}</span>
                <Link to={`/painel/escola/alunos?turmaId=${t.id}`} className={`${cx.link} text-[13px] no-underline`}>
                  {t.qtdAlunos} {t.qtdAlunos === 1 ? 'aluno' : 'alunos'}
                </Link>
              </span>
              {!t.ativo && <Selo tom="neutro">Desativada</Selo>}
              {/* Celular: os três botões lado a lado numa grade (sem quebrar em duas linhas). */}
              <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:flex-wrap">
                <button type="button" onClick={() => setModal({ tipo: 'renomear', turma: t })} className={`${cx.botaoLinha} max-sm:px-1`}>
                  Renomear
                </button>
                {t.qtdAlunos > 0 && (
                  <button type="button" onClick={() => setModal({ tipo: 'mover', turma: t })} className={`${cx.botaoLinha} max-sm:px-1`}>
                    Mover alunos
                  </button>
                )}
                <button type="button" onClick={() => void alternarAtiva(t)} className={`${cx.botaoLinha} max-sm:px-1`}>
                  {t.ativo ? 'Desativar' : 'Reativar'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="m-0 text-[13px] leading-snug text-texto-3">
        Virada de ano: crie as turmas do ano novo e use "Mover alunos" em cada turma do ano anterior. Saldo, carteirinha e responsáveis acompanham o aluno.
      </p>

      {modal?.tipo === 'nova' && (
        <ModalNome
          titulo="Nova turma"
          comAno={anoVisivel}
          aoFechar={() => setModal(null)}
          aoSalvar={async (nome, anoLetivo) => {
            await api.post('/v1/admin/turmas', { nome, anoLetivo });
            atualizar(qc);
            setAno(anoLetivo);
            setAviso(`Turma ${nome} criada em ${anoLetivo}.`);
          }}
        />
      )}
      {modal?.tipo === 'renomear' && (
        <ModalNome
          titulo={`Renomear ${modal.turma.nome}`}
          inicial={modal.turma.nome}
          aoFechar={() => setModal(null)}
          aoSalvar={async (nome) => {
            await api.patch(`/v1/admin/turmas/${modal.turma.id}`, { nome });
            atualizar(qc);
            setAviso(`Turma renomeada para ${nome}.`);
          }}
        />
      )}
      {modal?.tipo === 'mover' && <ModalMover origem={modal.turma} turmas={todas} aoFechar={() => setModal(null)} aoConcluir={setAviso} />}
    </>
  );
}

function ModalNome({
  titulo,
  inicial = '',
  comAno,
  aoSalvar,
  aoFechar,
}: {
  titulo: string;
  inicial?: string;
  /** Mostra o campo "ano letivo" (só na criação), com este valor inicial. */
  comAno?: number;
  aoSalvar: (nome: string, anoLetivo: number) => Promise<void>;
  aoFechar: () => void;
}) {
  const [nome, setNome] = useState(inicial);
  const [ano, setAno] = useState(String(comAno ?? ''));
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const anoOk = comAno === undefined || /^20\d{2}$/.test(ano);
  const valido = nome.trim().length > 0 && nome.trim() !== inicial && anoOk;

  return (
    <Modal aberto aoFechar={aoFechar} rotulo={titulo} className="w-[440px]">
      <form
        className="flex flex-col gap-4 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valido) return;
          setEnviando(true);
          setErro(null);
          aoSalvar(nome.trim(), Number(ano))
            .then(aoFechar)
            .catch((x: unknown) => (setErro(x), setEnviando(false)));
        }}
      >
        <h2 className="m-0 text-xl font-extrabold">{titulo}</h2>
        <label className={cx.rotulo}>
          Nome
          <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} placeholder="Ex.: 7º B" className={cx.campo} />
        </label>
        {comAno !== undefined && (
          <label className={cx.rotulo}>
            Ano letivo
            <input inputMode="numeric" value={ano} onChange={(e) => setAno(e.target.value.replace(/\D/g, '').slice(0, 4))} className={`${cx.campo} max-w-[140px]`} />
          </label>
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

function ModalMover({ origem, turmas, aoFechar, aoConcluir }: { origem: Turma; turmas: Turma[]; aoFechar: () => void; aoConcluir: (m: string) => void }) {
  const qc = useQueryClient();
  const destinos = turmasDeDestino(turmas, origem);
  const [paraId, setParaId] = useState(String(destinos[0]?.id ?? ''));
  const [todos, setTodos] = useState(true);
  const [escolhidos, setEscolhidos] = useState<Set<number>>(new Set());
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  // Só carrega a lista de alunos se a pessoa quiser escolher um a um.
  const alunos = useAlunos({ turmaId: origem.id }, !todos);
  const lista = todos ? [] : (alunos.data?.pages.flatMap((p) => p.itens) ?? []).filter((a) => a.status !== 'ENCERRADO');
  const destino = destinos.find((t) => String(t.id) === paraId);
  const quantos = todos ? origem.qtdAlunos : escolhidos.size;
  const valido = destino !== undefined && quantos > 0;

  const mover = async () => {
    if (!destino) return;
    setEnviando(true);
    setErro(null);
    try {
      const r = await api.patch<{ movidos: number }>('/v1/admin/turmas/mover-alunos', {
        deTurmaId: origem.id,
        paraTurmaId: destino.id,
        ...(todos ? {} : { alunoIds: [...escolhidos] }),
      });
      atualizar(qc);
      aoConcluir(`${r.movidos} ${r.movidos === 1 ? 'aluno movido' : 'alunos movidos'} de ${origem.nome} para ${destino.nome} (${destino.anoLetivo}).`);
      aoFechar();
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  };

  return (
    <Modal aberto aoFechar={aoFechar} rotulo={`Mover alunos de ${origem.nome}`} className="w-[520px]">
      <div className="flex max-h-[calc(100vh-32px)] flex-col gap-4 overflow-y-auto p-6">
        <h2 className="m-0 text-xl font-extrabold">
          Mover alunos de {origem.nome} ({origem.anoLetivo})
        </h2>
        {destinos.length === 0 ? (
          <p className="m-0 text-[15px] text-texto-2">Não há outra turma ativa para receber os alunos. Crie a turma de destino primeiro.</p>
        ) : (
          <label className={cx.rotulo}>
            Para a turma
            <select value={paraId} onChange={(e) => setParaId(e.target.value)} className={cx.campo}>
              {destinos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome} ({t.anoLetivo})
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Quais alunos">
          {[true, false].map((v) => (
            <button
              key={String(v)}
              type="button"
              role="radio"
              aria-checked={todos === v}
              onClick={() => setTodos(v)}
              className={`h-11 rounded-xl text-[15px] font-bold ${todos === v ? 'bg-texto text-white' : 'border border-borda-2 bg-superficie'}`}
            >
              {v ? `Todos (${origem.qtdAlunos})` : 'Escolher alunos'}
            </button>
          ))}
        </div>
        {!todos && (
          <div className="flex flex-col gap-1">
            {alunos.isLoading && <Carregando />}
            {alunos.isError && <MensagemErro erro={alunos.error} />}
            {lista.map((a) => (
              <label key={a.id} className="flex min-h-11 cursor-pointer items-center gap-3 border-t border-neutro text-[15px]">
                <input
                  type="checkbox"
                  checked={escolhidos.has(a.id)}
                  onChange={() =>
                    setEscolhidos((s) => {
                      const n = new Set(s);
                      if (n.has(a.id)) n.delete(a.id);
                      else n.add(a.id);
                      return n;
                    })
                  }
                  className="size-5 accent-texto"
                />
                <span className="grow font-semibold">{a.nome}</span>
                <span className="text-[13px] text-texto-3">{a.matricula}</span>
              </label>
            ))}
            {alunos.hasNextPage && (
              <button type="button" onClick={() => void alunos.fetchNextPage()} className={`${cx.botaoLinha} self-center`}>
                Carregar mais
              </button>
            )}
          </div>
        )}
        {erro !== null && <MensagemErro erro={erro} />}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
            Cancelar
          </button>
          <button type="button" onClick={() => void mover()} disabled={!valido || enviando} className={cx.botaoPrimario}>
            {enviando ? 'Movendo…' : `Mover ${quantos} ${quantos === 1 ? 'aluno' : 'alunos'}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}

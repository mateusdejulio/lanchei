// Alunos na Cantina (etapa6 §4.5): só CONSULTA (nome, turma, situação e
// saldo). Cadastrar, editar e cuidar de responsáveis é da Diretoria.
// Como na Diretoria, a lista mostra as iniciais e não a foto (cada foto
// baixada é auditada); a foto aparece na ficha.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { formatarCentavos } from '@lanchei/shared';
import { iniciais } from '../../compartilhado/sessao';
import { useAlunos, useTurmas } from '../consultas';
import { ROTULO_STATUS_ALUNO } from '../textos';
import { CabecalhoPagina, Carregando, cx, MensagemErro, Selo } from '../ui';

export function AlunosCantina() {
  const [params, setParams] = useSearchParams();
  const turmaId = params.get('turmaId') ?? '';
  const status = params.get('status') ?? '';
  const [busca, setBusca] = useState(params.get('busca') ?? '');

  useEffect(() => {
    const t = setTimeout(() => mudar('busca', busca.trim()), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca]);

  function mudar(chave: string, valor: string) {
    setParams(
      (atual) => {
        const p = new URLSearchParams(atual);
        if (valor) p.set(chave, valor);
        else p.delete(chave);
        return p;
      },
      { replace: true },
    );
  }

  const turmas = useTurmas();
  const alunos = useAlunos({
    busca: params.get('busca') || undefined,
    turmaId: turmaId ? Number(turmaId) : undefined,
    status: status || undefined,
  });
  const lista = alunos.data?.pages.flatMap((p) => p.itens) ?? [];

  return (
    <>
      <CabecalhoPagina titulo="Alunos" />

      <div className="flex flex-wrap gap-2.5">
        <label className={`${cx.rotulo} flex-[1_1_280px]`}>
          Buscar
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou matrícula" className={cx.campo} />
        </label>
        <label className={`${cx.rotulo} flex-[1_1_160px] sm:flex-[0_1_200px]`}>
          Turma
          <select value={turmaId} onChange={(e) => mudar('turmaId', e.target.value)} className={cx.campo}>
            <option value="">Todas</option>
            {turmas.data?.itens.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </label>
        <label className={`${cx.rotulo} flex-[1_1_140px] sm:flex-[0_1_170px]`}>
          Situação
          <select value={status} onChange={(e) => mudar('status', e.target.value)} className={cx.campo}>
            <option value="">Todas</option>
            <option value="ATIVO">Ativos</option>
            <option value="INATIVO">Inativos</option>
            <option value="ENCERRADO">Encerrados</option>
          </select>
        </label>
      </div>

      {alunos.isError && <MensagemErro erro={alunos.error} />}
      {alunos.isLoading && <Carregando />}
      {alunos.data && lista.length === 0 && <p className="m-0 py-4 text-[15px] text-texto-3">Nenhum aluno encontrado.</p>}

      {lista.length > 0 && (
        <ul className={`${cx.cartao} m-0 flex list-none flex-col p-0`}>
          {lista.map((a, i) => (
            <li key={a.id} className={i > 0 ? 'border-t border-neutro' : ''}>
              <Link to={String(a.id)} className="flex min-h-14 items-center gap-3 px-4 py-2.5 text-texto no-underline hover:bg-fundo">
                <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-placeholder text-sm font-bold text-texto-4">
                  {iniciais(a.nome)}
                </span>
                <span className="flex min-w-0 grow flex-col">
                  <span className="truncate text-[15px] font-bold">{a.nome}</span>
                  <span className="text-[13px] font-semibold text-texto-3">
                    {a.turma?.nome ?? 'Sem turma'} · {a.matricula}
                  </span>
                </span>
                {a.status !== 'ATIVO' && <Selo tom="neutro">{ROTULO_STATUS_ALUNO[a.status]}</Selo>}
                <span className="shrink-0 text-right">
                  <span className="block text-[13px] font-semibold text-texto-3">Saldo</span>
                  <span className="text-[15px] font-extrabold">{formatarCentavos(a.saldoCentavos)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {alunos.hasNextPage && (
        <button type="button" onClick={() => void alunos.fetchNextPage()} disabled={alunos.isFetchingNextPage} className={`${cx.botaoSecundario} self-center`}>
          {alunos.isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
        </button>
      )}
    </>
  );
}

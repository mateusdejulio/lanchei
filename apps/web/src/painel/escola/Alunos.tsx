// Alunos da Diretoria (etapa6 §5.2; canvas "Diretoria · Alunos").
//
// Os filtros ficam na URL (?pendencia=SEM_FOTO&turmaId=3&busca=ana): assim os
// cartões do início abrem a lista já filtrada, e o "voltar" do navegador
// volta para o mesmo filtro.
//
// A lista mostra as INICIAIS, não a foto: cada foto baixada é uma consulta
// auditada (dado de menor) e 50 fotos por página encheriam a auditoria sem
// necessidade. A foto aparece na ficha do aluno.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { AlunoNaLista, Pendencia } from '@lanchei/shared';
import { iniciais } from '../../compartilhado/sessao';
import { useAlunos, usePendencias, useTurmas } from '../consultas';
import { seloCarteirinha, ROTULO_STATUS_ALUNO, textoResponsaveis } from '../textos';
import { CabecalhoPagina, Carregando, cx, MensagemErro, Selo } from '../ui';
import { ModalNovoAluno } from './NovoAluno';

export function AlunosEscola() {
  const [params, setParams] = useSearchParams();
  const pendencia = (params.get('pendencia') ?? '') as Pendencia | '';
  const turmaId = params.get('turmaId') ?? '';
  const status = params.get('status') ?? '';
  const [busca, setBusca] = useState(params.get('busca') ?? '');
  const [novo, setNovo] = useState(false);

  // Busca com "debounce": espera a pessoa parar de digitar (300 ms) antes de consultar.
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
  const contagem = usePendencias();
  const alunos = useAlunos({
    busca: params.get('busca') || undefined,
    turmaId: turmaId ? Number(turmaId) : undefined,
    status: status || undefined,
    pendencia: pendencia || undefined,
  });
  const lista = alunos.data?.pages.flatMap((p) => p.itens) ?? [];

  const c = contagem.data;
  const chips: { valor: Pendencia | ''; nome: string }[] = [
    { valor: '', nome: 'Todos' },
    { valor: 'SEM_CARTEIRINHA', nome: `Sem carteirinha${c ? ` · ${c.semCarteirinha}` : ''}` },
    { valor: 'SEM_FOTO', nome: `Sem foto${c ? ` · ${c.semFoto}` : ''}` },
    { valor: 'SEM_RESPONSAVEL', nome: `Sem responsável${c ? ` · ${c.semResponsavel}` : ''}` },
    ...(c && c.convitesVencidos > 0 ? [{ valor: 'CONVITE_VENCIDO' as const, nome: `Convite vencido · ${c.convitesVencidos}` }] : []),
    ...(c && c.convitesNaoEnviados > 0 ? [{ valor: 'CONVITE_NAO_ENVIADO' as const, nome: `Convite não enviado · ${c.convitesNaoEnviados}` }] : []),
  ];

  return (
    <>
      <CabecalhoPagina
        titulo="Alunos"
        direita={
          <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
            <Link to="/painel/escola/importar" className={`${cx.botaoSecundario} grow no-underline sm:grow-0`}>
              Importar planilha
            </Link>
            <button type="button" onClick={() => setNovo(true)} className={`${cx.botaoPrimario} grow sm:grow-0`}>
              Novo aluno
            </button>
          </div>
        }
      />

      <div className="sem-barra -mx-4 flex gap-2.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Pendências">
        {chips.map((ch) => {
          const ativo = pendencia === ch.valor;
          return (
            <button
              key={ch.valor || 'todos'}
              type="button"
              aria-pressed={ativo}
              onClick={() => mudar('pendencia', ch.valor)}
              className={`h-10 shrink-0 rounded-full px-3.5 text-sm font-bold ${ativo ? 'bg-texto text-white' : 'border border-borda-2 bg-superficie text-texto'}`}
            >
              {ch.nome}
            </button>
          );
        })}
      </div>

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
                {t.ativo ? '' : ' (desativada)'}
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
      {alunos.data && lista.length === 0 && (
        <p className="m-0 py-4 text-[15px] text-texto-3">Nenhum aluno encontrado{pendencia || params.get('busca') || turmaId || status ? ' com esses filtros' : ''}.</p>
      )}

      {lista.length > 0 && (
        <>
          {/* Computador e tablet: tabela (canvas). */}
          <div className={`${cx.cartao} hidden overflow-x-auto sm:block`}>
            <table className="w-full min-w-[720px] border-collapse text-[15px]">
              <thead>
                <tr className="text-left text-[13px] text-texto-3">
                  <th className="px-4 py-3 font-bold">Aluno</th>
                  <th className="px-4 py-3 font-bold">Matrícula</th>
                  <th className="px-4 py-3 font-bold">Turma</th>
                  <th className="px-4 py-3 font-bold">Carteirinha</th>
                  <th className="px-4 py-3 font-bold">Responsáveis</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((a) => (
                  <LinhaAluno key={a.id} aluno={a} />
                ))}
              </tbody>
            </table>
          </div>
          {/* Celular: cartões (etapa6 §3: tabelas viram cartões). */}
          <ul className="m-0 flex list-none flex-col gap-2 p-0 sm:hidden">
            {lista.map((a) => (
              <CartaoAluno key={a.id} aluno={a} />
            ))}
          </ul>
        </>
      )}

      {alunos.hasNextPage && (
        <button type="button" onClick={() => void alunos.fetchNextPage()} disabled={alunos.isFetchingNextPage} className={`${cx.botaoSecundario} self-center`}>
          {alunos.isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
        </button>
      )}

      {novo && <ModalNovoAluno aoFechar={() => setNovo(false)} />}
    </>
  );
}

function Iniciais({ nome }: { nome: string }) {
  return (
    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-placeholder text-sm font-bold text-texto-4">
      {iniciais(nome)}
    </span>
  );
}

function LinhaAluno({ aluno: a }: { aluno: AlunoNaLista }) {
  const cart = seloCarteirinha(a.carteirinha);
  const resp = textoResponsaveis(a);
  return (
    <tr className="border-t border-neutro">
      <td className="px-4 py-2.5">
        <Link to={String(a.id)} className="flex items-center gap-3 font-bold text-texto no-underline hover:underline">
          <Iniciais nome={a.nome} />
          <span>{a.nome}</span>
          {a.status !== 'ATIVO' && <Selo tom="neutro">{ROTULO_STATUS_ALUNO[a.status]}</Selo>}
        </Link>
      </td>
      <td className="px-4 py-2.5 text-texto-2">{a.matricula}</td>
      <td className="px-4 py-2.5 text-texto-2">{a.turma?.nome ?? '—'}</td>
      <td className="px-4 py-2.5">{a.status === 'ENCERRADO' ? '—' : <Selo tom={cart.tom}>{cart.texto}</Selo>}</td>
      <td className={`px-4 py-2.5 font-semibold ${resp.falta && a.status === 'ATIVO' ? 'text-aviso-texto' : 'text-texto'}`}>{resp.texto}</td>
    </tr>
  );
}

function CartaoAluno({ aluno: a }: { aluno: AlunoNaLista }) {
  const cart = seloCarteirinha(a.carteirinha);
  const resp = textoResponsaveis(a);
  return (
    <li>
      <Link to={String(a.id)} className={`${cx.cartao} flex items-center gap-3 p-3 text-texto no-underline`}>
        <Iniciais nome={a.nome} />
        <span className="flex min-w-0 grow flex-col gap-1">
          <span className="truncate text-[15px] font-bold">{a.nome}</span>
          <span className="text-[13px] font-semibold text-texto-3">
            {a.turma?.nome ?? 'Sem turma'} · {a.matricula}
          </span>
          <span className="flex flex-wrap gap-1.5">
            {a.status !== 'ATIVO' ? <Selo tom="neutro">{ROTULO_STATUS_ALUNO[a.status]}</Selo> : <Selo tom={cart.tom}>{cart.texto}</Selo>}
            {a.status === 'ATIVO' && resp.falta && <Selo tom="aviso">Responsáveis: {resp.texto.toLowerCase()}</Selo>}
          </span>
        </span>
      </Link>
    </li>
  );
}

// Ficha do aluno na Diretoria (etapa6 §5.3; canvas "Diretoria · Ficha do
// aluno — Histórico"). Cabeçalho com foto, dados e saldo + abas.
// A aba fica na URL (?aba=responsaveis) para o "voltar" e os links funcionarem.
import { useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { formatarCentavos, type FichaAlunoEscola } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { useSessao } from '../../compartilhado/sessao';
import { IconeCamera } from '../../compartilhado/ui/Icones';
import { FotoAluno } from '../../caixa/componentes/FotoAluno';
import { chavesPainel, useFichaEscola } from '../consultas';
import { HistoricoAluno } from '../compartilhado/HistoricoAluno';
import { ROTULO_STATUS_ALUNO } from '../textos';
import { useDefinirTitulo } from '../layout/titulo';
import { Carregando, cx, MensagemErro, textoDoErro } from '../ui';
import { AbaCarteirinha, AbaDados, AbaRegras, AbaResponsaveis } from './AbasFicha';

const ABAS = [
  { id: 'historico', nome: 'Histórico' },
  { id: 'responsaveis', nome: 'Responsáveis' },
  { id: 'carteirinha', nome: 'Carteirinha' },
  { id: 'regras', nome: 'Regras dos pais' },
  { id: 'dados', nome: 'Dados' },
] as const;
type Aba = (typeof ABAS)[number]['id'];

export function FichaAlunoEscola() {
  const id = Number(useParams().id);
  const [params, setParams] = useSearchParams();
  const aba = (ABAS.find((a) => a.id === params.get('aba'))?.id ?? 'historico') as Aba;
  const ficha = useFichaEscola(id);
  const { usuario } = useSessao();
  useDefinirTitulo('Ficha do aluno');

  if (!Number.isInteger(id) || id <= 0) return <MensagemErro>Aluno não encontrado.</MensagemErro>;

  return (
    <>
      <Link to="/painel/escola/alunos" className={`${cx.link} text-sm no-underline`}>
        ← Alunos
      </Link>
      {ficha.isLoading && <Carregando />}
      {ficha.isError && <MensagemErro erro={ficha.error} />}
      {ficha.data && (
        <>
          <CabecalhoAluno ficha={ficha.data} />

          <div role="tablist" aria-label="Seções do aluno" className="sem-barra -mx-4 flex gap-1.5 overflow-x-auto border-b border-borda px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {ABAS.map((a) => {
              const ativa = a.id === aba;
              return (
                <button
                  key={a.id}
                  type="button"
                  role="tab"
                  aria-selected={ativa}
                  onClick={() => setParams({ aba: a.id }, { replace: true })}
                  className={`h-11 shrink-0 border-0 bg-transparent px-4 text-[15px] font-bold ${
                    ativa ? 'text-texto shadow-[inset_0_-3px_0_var(--color-marca)]' : 'text-texto-3'
                  }`}
                >
                  {a.nome}
                </button>
              );
            })}
          </div>

          <div role="tabpanel" aria-label={ABAS.find((a) => a.id === aba)?.nome} className="flex flex-col gap-4">
            {aba === 'historico' && (
              <HistoricoAluno
                escola={usuario?.escola?.nome ?? ''}
                aluno={{
                  id,
                  nome: ficha.data.aluno.nome,
                  matricula: ficha.data.aluno.matricula,
                  turma: ficha.data.aluno.turma?.nome ?? null,
                  saldoCentavos: ficha.data.saldoCentavos,
                }}
              />
            )}
            {aba === 'responsaveis' && <AbaResponsaveis ficha={ficha.data} />}
            {aba === 'carteirinha' && <AbaCarteirinha ficha={ficha.data} />}
            {aba === 'regras' && <AbaRegras ficha={ficha.data} />}
            {aba === 'dados' && <AbaDados ficha={ficha.data} />}
          </div>
        </>
      )}
    </>
  );
}

function CabecalhoAluno({ ficha }: { ficha: FichaAlunoEscola }) {
  const a = ficha.aluno;
  const qc = useQueryClient();
  const entrada = useRef<HTMLInputElement>(null);
  const [versaoFoto, setVersaoFoto] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const podeMudar = a.status !== 'ENCERRADO';

  // No celular, o seletor de arquivo oferece "Tirar foto" (câmera) ou a galeria.
  // O servidor recorta em quadrado mirando o rosto e reduz o tamanho.
  const enviarFoto = async (arquivo: File) => {
    setEnviando(true);
    setErro(null);
    try {
      const form = new FormData();
      form.append('foto', arquivo);
      await api.put(`/v1/admin/alunos/${a.id}/foto`, form, { timeoutMs: 60_000 });
      setVersaoFoto((v) => v + 1);
      void qc.invalidateQueries({ queryKey: chavesPainel.ficha(a.id) });
      void qc.invalidateQueries({ queryKey: chavesPainel.alunos });
      void qc.invalidateQueries({ queryKey: chavesPainel.pendencias });
    } catch (e) {
      setErro(textoDoErro(e));
    } finally {
      setEnviando(false);
      if (entrada.current) entrada.current.value = '';
    }
  };

  return (
    <section className={`${cx.cartao} flex flex-wrap items-center gap-5 p-4 sm:p-5`}>
      <div className="relative shrink-0">
        <FotoAluno alunoId={a.temFoto ? a.id : null} nome={a.nome} tamanho={96} origem="admin" versao={versaoFoto} />
        {podeMudar && (
          <>
            <button
              type="button"
              onClick={() => entrada.current?.click()}
              disabled={enviando}
              aria-label={a.temFoto ? 'Trocar foto' : 'Adicionar foto'}
              title={a.temFoto ? 'Trocar foto' : 'Adicionar foto'}
              className="absolute -right-2 -bottom-2 flex size-11 items-center justify-center rounded-full border-2 border-superficie bg-texto text-white disabled:opacity-60"
            >
              <IconeCamera />
            </button>
            <input
              ref={entrada}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void enviarFoto(f);
              }}
            />
          </>
        )}
      </div>
      <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1">
        <h1 className="m-0 text-[22px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[26px]">{a.nome}</h1>
        <span className="text-[15px] font-semibold text-texto-2">
          {a.turma?.nome ?? 'Sem turma'} · Matrícula {a.matricula} · {ROTULO_STATUS_ALUNO[a.status]}
        </span>
        {enviando && <span className="text-sm font-semibold text-texto-3">Enviando foto…</span>}
        {erro && (
          <span role="alert" className="text-sm font-semibold text-recusado">
            {erro}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-0.5 sm:items-end">
        <span className="text-[13px] font-bold text-texto-3">Saldo atual</span>
        <span className="text-[26px] font-extrabold">{formatarCentavos(ficha.saldoCentavos)}</span>
      </div>
    </section>
  );
}

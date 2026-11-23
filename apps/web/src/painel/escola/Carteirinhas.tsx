// Carteirinhas em lote (etapa6 §5.5): escolhe a turma, confere quem está
// sem carteirinha e emite todas de uma vez. A API só emite para os alunos
// ATIVOS da turma SEM carteirinha viva: quem já tem não é afetado (para
// trocar a de um aluno, a emissão individual fica na ficha dele).
//
// O QR só existe na resposta da emissão, então a tela vai DIRETO para a
// impressão (a mesma da emissão individual: 8 por folha A4).
import { useState } from 'react';
import { Link } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { hojeISO, type CarteirinhaParaImprimir } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { useSessao } from '../../compartilhado/sessao';
import { chavesPainel, useAlunos, useFuso, useTurmas } from '../consultas';
import { ImpressaoCarteirinhas } from '../compartilhado/ImpressaoCarteirinhas';
import { ModalConfirmar } from '../compartilhado/ModalConfirmar';
import { CabecalhoPagina, Carregando, cx, MensagemErro, MensagemOk } from '../ui';

export function CarteirinhasEscola() {
  const qc = useQueryClient();
  const { usuario } = useSessao();
  const fuso = useFuso();
  const anoAtual = Number(hojeISO(fuso).slice(0, 4));
  const turmas = useTurmas();
  // Turmas ativas, as do ano atual primeiro.
  const ativas = (turmas.data?.itens ?? []).filter((t) => t.ativo).sort((a, b) => Number(b.anoLetivo === anoAtual) - Number(a.anoLetivo === anoAtual));
  const [escolhida, setEscolhida] = useState('');
  const turmaId = escolhida || String(ativas[0]?.id ?? '');
  const turma = ativas.find((t) => String(t.id) === turmaId);

  const semCarteirinha = useAlunos({ turmaId: Number(turmaId), pendencia: 'SEM_CARTEIRINHA' }, turmaId !== '');
  const lista = semCarteirinha.data?.pages.flatMap((p) => p.itens) ?? [];
  const temMais = semCarteirinha.hasNextPage;

  const [confirmando, setConfirmando] = useState(false);
  const [impressao, setImpressao] = useState<CarteirinhaParaImprimir[] | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const emitir = async () => {
    const r = await api.post<{ itens: CarteirinhaParaImprimir[] }>(`/v1/admin/turmas/${turmaId}/carteirinhas`);
    void qc.invalidateQueries({ queryKey: chavesPainel.alunos });
    void qc.invalidateQueries({ queryKey: chavesPainel.pendencias });
    if (r.itens.length === 0) setAviso('Todos os alunos ativos desta turma já têm carteirinha. Nada foi emitido.');
    else setImpressao(r.itens);
  };

  return (
    <>
      <CabecalhoPagina titulo="Carteirinhas" />
      {aviso && <MensagemOk>{aviso}</MensagemOk>}
      <p className="m-0 max-w-[720px] text-[15px] leading-snug text-texto-2">
        Emita as carteirinhas de uma turma inteira de uma vez (só para quem ainda não tem). Para trocar a de um aluno que perdeu, abra a ficha dele, na aba
        Carteirinha.
      </p>

      {turmas.isLoading && <Carregando />}
      {turmas.isError && <MensagemErro erro={turmas.error} />}
      {turmas.data && ativas.length === 0 && (
        <p className="m-0 text-[15px] text-texto-2">
          Nenhuma turma ativa.{' '}
          <Link to="/painel/escola/turmas" className={cx.link}>
            Criar turmas
          </Link>
        </p>
      )}

      {ativas.length > 0 && (
        <section className={`${cx.cartao} flex flex-col gap-4 p-5`}>
          <label className={`${cx.rotulo} max-w-[320px]`}>
            Turma
            <select value={turmaId} onChange={(e) => (setEscolhida(e.target.value), setAviso(null))} className={cx.campo}>
              {ativas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome} ({t.anoLetivo}) · {t.qtdAlunos} {t.qtdAlunos === 1 ? 'aluno' : 'alunos'}
                </option>
              ))}
            </select>
          </label>

          {semCarteirinha.isLoading && <Carregando />}
          {semCarteirinha.isError && <MensagemErro erro={semCarteirinha.error} />}
          {semCarteirinha.data && lista.length === 0 && <p className="m-0 text-[15px] font-semibold text-aprovado-texto">Todos os alunos ativos desta turma já têm carteirinha.</p>}
          {lista.length > 0 && (
            <>
              <p className="m-0 text-[15px] font-bold">
                {temMais ? `Mais de ${lista.length}` : lista.length} {lista.length === 1 && !temMais ? 'aluno sem carteirinha' : 'alunos sem carteirinha'}
              </p>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {lista.map((a) => (
                  <li key={a.id} className="rounded-full bg-neutro px-3 py-1.5 text-sm font-semibold">
                    {a.nome}
                    {!a.temFoto && <span className="text-aviso-texto"> · sem foto</span>}
                  </li>
                ))}
              </ul>
              {lista.some((a) => !a.temFoto) && (
                <p className="m-0 text-[13px] font-semibold text-texto-3">
                  Quem está sem foto sai com as iniciais no cartão. Se puser a foto depois (na ficha do aluno), o caixa já passa a mostrá-la; só o
                  cartão impresso continua com as iniciais.
                </p>
              )}
              <button type="button" onClick={() => setConfirmando(true)} className={`${cx.botaoPrimario} self-start`}>
                Emitir carteirinhas de {turma?.nome}
              </button>
            </>
          )}
        </section>
      )}

      {confirmando && turma && (
        <ModalConfirmar
          titulo={`Emitir as carteirinhas de ${turma.nome}?`}
          rotuloBotao="Emitir e imprimir"
          aoConfirmar={emitir}
          aoFechar={() => setConfirmando(false)}
        >
          <p className="m-0">Serão emitidas para os alunos ativos da turma que ainda não têm carteirinha. As que já existem continuam valendo.</p>
          <p className="m-0 font-semibold text-texto">O QR só aparece agora: tenha a impressora pronta ou salve o PDF.</p>
        </ModalConfirmar>
      )}
      {impressao && <ImpressaoCarteirinhas itens={impressao} escola={usuario?.escola?.nome ?? ''} aoFechar={() => setImpressao(null)} />}
    </>
  );
}

// Início da Diretoria (etapa6 §5.1): o "o que falta fazer" da secretaria.
// Cada cartão abre a lista de alunos já filtrada pela pendência.
// Não está no canvas: segue o mesmo visual dos cartões do início da Cantina.
import { Link } from 'react-router';
import { useSessao } from '../../compartilhado/sessao';
import { usePendencias } from '../consultas';
import { CabecalhoPagina, Carregando, cx, MensagemErro } from '../ui';

export function InicioEscola() {
  const { usuario } = useSessao();
  const p = usePendencias();
  const d = p.data;

  const cartoes = d
    ? [
        { rotulo: 'Alunos ativos', valor: d.alunosAtivos, nota: 'Ver todos', filtro: '', pendencia: false },
        { rotulo: 'Sem carteirinha', valor: d.semCarteirinha, nota: 'Emitir e imprimir', filtro: 'SEM_CARTEIRINHA', pendencia: true },
        { rotulo: 'Sem foto', valor: d.semFoto, nota: 'A foto aparece no caixa', filtro: 'SEM_FOTO', pendencia: true },
        { rotulo: 'Sem responsável vinculado', valor: d.semResponsavel, nota: 'Convidar os pais', filtro: 'SEM_RESPONSAVEL', pendencia: true },
        { rotulo: 'Convites vencidos', valor: d.convitesVencidos, nota: 'Reenviar o convite', filtro: 'CONVITE_VENCIDO', pendencia: true },
        ...(d.convitesNaoEnviados > 0
          ? [{ rotulo: 'Convites não enviados', valor: d.convitesNaoEnviados, nota: 'O e-mail falhou: reenviar', filtro: 'CONVITE_NAO_ENVIADO', pendencia: true }]
          : []),
      ]
    : [];

  return (
    <>
      <CabecalhoPagina titulo="O que falta fazer" sobretitulo={usuario?.escola?.nome} />
      {p.isError && <MensagemErro erro={p.error} />}
      {p.isLoading && <Carregando />}
      {d && (
        <section aria-label="Pendências" className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fit,minmax(200px,1fr))] sm:gap-3">
          {cartoes.map((c) => {
            const atencao = c.pendencia && c.valor > 0;
            return (
              <Link
                key={c.rotulo}
                to={c.filtro ? `alunos?pendencia=${c.filtro}` : 'alunos'}
                className={`${cx.cartao} flex flex-col gap-1.5 p-3.5 text-texto no-underline hover:border-borda-2 sm:p-[18px] ${atencao ? 'border-aviso-texto/40' : ''}`}
              >
                <span className="text-[13px] font-semibold text-texto-3 sm:text-sm">{c.rotulo}</span>
                <span className={`text-[22px] font-extrabold tracking-[-0.02em] sm:text-[28px] ${atencao ? 'text-aviso-texto' : ''}`}>{c.valor}</span>
                <span className="text-[13px] font-semibold text-diretoria">{c.valor > 0 || !c.pendencia ? c.nota : 'Tudo em dia'}</span>
              </Link>
            );
          })}
        </section>
      )}
      {d && d.alunosAtivos === 0 && (
        <p className="m-0 text-[15px] text-texto-2">
          Nenhum aluno cadastrado ainda. Comece pelas <Link to="turmas" className={cx.link}>turmas</Link> e depois{' '}
          <Link to="alunos" className={cx.link}>cadastre ou importe os alunos</Link>.
        </p>
      )}
    </>
  );
}

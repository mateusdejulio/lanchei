// Aba "Histórico" da ficha do aluno: igual para a Cantina e a Diretoria
// (etapa6 §5.3; canvas "Diretoria · Ficha do aluno — Histórico").
//
// LGPD: abrir o histórico gera auditoria HISTORICO_VISUALIZAR no servidor;
// "Baixar CSV" e "Exportar para os responsáveis" geram HISTORICO_EXPORTAR.
// O aviso no rodapé deixa isso claro para quem consulta.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  formatarCentavos,
  formatarData,
  formatarHora,
  hojeISO,
  type LinhaExtrato,
  type Pagina,
  type TipoExtrato,
} from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { baixarArquivo } from '../baixar';
import { useExtrato, useFuso, type FiltrosExtrato } from '../consultas';
import { ultimosMeses } from '../periodos';
import { descricaoDoExtrato, FILTRO_TIPO_EXTRATO, ROTULO_TIPO_EXTRATO, TOM_TIPO_EXTRATO, valorDoExtrato } from '../textos';
import { Carregando, cx, MensagemErro, Selo, textoDoErro } from '../ui';
import { AreaImpressao } from './AreaImpressao';

export interface DadosDoAluno {
  id: number;
  nome: string;
  matricula: string;
  turma: string | null;
  saldoCentavos: number;
}

export function HistoricoAluno({ aluno, escola }: { aluno: DadosDoAluno; escola: string }) {
  const fuso = useFuso();
  const meses = ultimosMeses(hojeISO(fuso));
  const [mes, setMes] = useState(meses[0]!.valor);
  const [tipo, setTipo] = useState<TipoExtrato | ''>('');
  const [imprimindo, setImprimindo] = useState(false);
  const [baixando, setBaixando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  const periodo = meses.find((m) => m.valor === mes) ?? meses[0]!;
  const filtros: FiltrosExtrato = { de: periodo.de, ate: periodo.ate, tipo: tipo || undefined };
  const extrato = useExtrato(aluno.id, filtros);
  const linhas = extrato.data?.pages.flatMap((p) => p.itens) ?? [];

  const baixarCsv = async () => {
    setBaixando(true);
    setErroAcao(null);
    try {
      await baixarArquivo(`/v1/admin/alunos/${aluno.id}/extrato.csv`, `extrato-${aluno.matricula}-${periodo.valor}.csv`, { ...filtros });
    } catch (e) {
      setErroAcao(textoDoErro(e));
    } finally {
      setBaixando(false);
    }
  };

  const dataHora = (d: string) => `${formatarData(d, fuso).slice(0, 5)} ${formatarHora(d, fuso)}`;

  return (
    <>
      <div className="flex flex-wrap items-end gap-2.5">
        <label className={`${cx.rotulo} flex-[1_1_180px] sm:flex-[0_1_220px]`}>
          Período
          <select value={mes} onChange={(e) => setMes(e.target.value)} className={cx.campo}>
            {meses.map((m) => (
              <option key={m.valor} value={m.valor}>
                {m.rotulo}
              </option>
            ))}
          </select>
        </label>
        <label className={`${cx.rotulo} flex-[1_1_150px] sm:flex-[0_1_200px]`}>
          Tipo
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoExtrato | '')} className={cx.campo}>
            {FILTRO_TIPO_EXTRATO.map((t) => (
              <option key={t.valor} value={t.valor}>
                {t.rotulo}
              </option>
            ))}
          </select>
        </label>
        <div className="hidden grow sm:block" />
        <button type="button" onClick={() => void baixarCsv()} disabled={baixando} className={`${cx.botaoSecundario} grow sm:grow-0`}>
          {baixando ? 'Baixando…' : 'Baixar CSV'}
        </button>
        <button type="button" onClick={() => setImprimindo(true)} className={`${cx.botaoPrimario} grow sm:grow-0`}>
          Exportar para os responsáveis
        </button>
      </div>

      {erroAcao && <MensagemErro>{erroAcao}</MensagemErro>}
      {extrato.isError && <MensagemErro erro={extrato.error} />}
      {extrato.isLoading && <Carregando />}
      {extrato.data && linhas.length === 0 && <p className="m-0 py-4 text-[15px] text-texto-3">Nada neste período.</p>}

      {linhas.length > 0 && (
        <>
          <div className={`${cx.cartao} hidden overflow-x-auto sm:block`}>
            <table className="w-full min-w-[720px] border-collapse text-[15px]">
              <thead>
                <tr className="text-left text-[13px] text-texto-3">
                  <th className="px-4 py-3 font-bold">Data</th>
                  <th className="px-4 py-3 font-bold">Tipo</th>
                  <th className="px-4 py-3 font-bold">Descrição</th>
                  <th className="px-4 py-3 text-right font-bold">Valor</th>
                  <th className="px-4 py-3 text-right font-bold">Saldo após</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => {
                  const recusada = l.tipo === 'RECUSADA';
                  return (
                    <tr key={l.id} className={`border-t border-neutro ${recusada ? 'text-texto-3' : ''}`}>
                      <td className="whitespace-nowrap px-4 py-3">{dataHora(l.criadoEm)}</td>
                      <td className="px-4 py-3">
                        <Selo tom={TOM_TIPO_EXTRATO[l.tipo]}>{ROTULO_TIPO_EXTRATO[l.tipo]}</Selo>
                      </td>
                      <td className="px-4 py-3">{descricaoDoExtrato(l)}</td>
                      <td className={`whitespace-nowrap px-4 py-3 text-right font-bold ${corDoValor(l)}`}>{valorDoExtrato(l.tipo, l.valorCentavos)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">{l.saldoAposCentavos === null ? '—' : formatarCentavos(l.saldoAposCentavos)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="m-0 flex list-none flex-col gap-2 p-0 sm:hidden">
            {linhas.map((l) => (
              <li key={l.id} className={`${cx.cartao} flex flex-col gap-1.5 p-3 ${l.tipo === 'RECUSADA' ? 'text-texto-3' : ''}`}>
                <div className="flex items-center justify-between gap-2">
                  <Selo tom={TOM_TIPO_EXTRATO[l.tipo]}>{ROTULO_TIPO_EXTRATO[l.tipo]}</Selo>
                  <span className={`text-[15px] font-bold ${corDoValor(l)}`}>{valorDoExtrato(l.tipo, l.valorCentavos)}</span>
                </div>
                <span className="text-[15px]">{descricaoDoExtrato(l)}</span>
                <span className="text-[13px] font-semibold text-texto-3">
                  {dataHora(l.criadoEm)}
                  {l.saldoAposCentavos !== null && ` · saldo ${formatarCentavos(l.saldoAposCentavos)}`}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {extrato.hasNextPage && (
        <button type="button" onClick={() => void extrato.fetchNextPage()} disabled={extrato.isFetchingNextPage} className={`${cx.botaoSecundario} self-center`}>
          {extrato.isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
        </button>
      )}
      <p className="m-0 text-[13px] text-texto-3">Consultas ao histórico ficam registradas na auditoria (dados de menores · LGPD).</p>

      {imprimindo && (
        <ImpressaoExtrato aluno={aluno} escola={escola} filtros={filtros} rotuloPeriodo={periodo.rotulo} aoFechar={() => setImprimindo(false)} />
      )}
    </>
  );
}

function corDoValor(l: LinhaExtrato) {
  if (l.tipo === 'RECUSADA') return 'text-texto-3';
  if (l.tipo === 'DEPOSITO') return 'text-aprovado-texto';
  if (l.tipo === 'ESTORNO' || l.tipo === 'REEMBOLSO') return 'text-diretoria-escuro';
  return 'text-texto';
}

/** Até 50 páginas de 100 linhas (5.000): mais que isso, melhor escolher um período menor. */
const MAX_PAGINAS = 50;

/**
 * "Exportar para os responsáveis": página A4 para imprimir ou salvar como PDF
 * pelo próprio navegador (custo zero, sem biblioteca de PDF). Busca o período
 * INTEIRO, do mais antigo para o mais novo, como num extrato de banco.
 */
function ImpressaoExtrato({
  aluno,
  escola,
  filtros,
  rotuloPeriodo,
  aoFechar,
}: {
  aluno: DadosDoAluno;
  escola: string;
  filtros: FiltrosExtrato;
  rotuloPeriodo: string;
  aoFechar: () => void;
}) {
  const fuso = useFuso();
  // useQuery (e não um useEffect): no modo de desenvolvimento o React monta
  // duas vezes, e a consulta seria feita (e auditada) em dobro.
  const tudo = useQuery({
    queryKey: ['admin', 'impressao-extrato', aluno.id, filtros],
    queryFn: async () => {
      const linhas: LinhaExtrato[] = [];
      let cursor: string | undefined;
      for (let i = 0; i < MAX_PAGINAS; i++) {
        const p = await api.get<Pagina<LinhaExtrato>>(`/v1/admin/alunos/${aluno.id}/extrato`, {
          // Só a 1ª página é auditada (como HISTORICO_EXPORTAR, por causa do impressao=true).
          query: { ...filtros, limite: 100, cursor, impressao: cursor ? undefined : true },
        });
        linhas.push(...p.itens);
        cursor = p.proximoCursor ?? undefined;
        if (!cursor) return { linhas: linhas.reverse(), completo: true };
      }
      return { linhas: linhas.reverse(), completo: false };
    },
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const agora = new Date();
  const tipoTexto = filtros.tipo ? ` · só ${FILTRO_TIPO_EXTRATO.find((t) => t.valor === filtros.tipo)?.rotulo.toLowerCase()}` : '';
  const celula = { padding: '1.6mm 2mm', borderBottom: '0.2mm solid #ccc', verticalAlign: 'top' } as const;

  return (
    <AreaImpressao titulo={`Extrato de ${aluno.nome}`} aoFechar={aoFechar} pronto={tudo.isSuccess}>
      <section className="folha-a4" style={{ fontSize: '9.5pt', fontFamily: 'var(--font-sans)' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '0.4mm solid #000', paddingBottom: '3mm' }}>
          <div>
            <div style={{ fontSize: '14pt', fontWeight: 800 }}>{escola}</div>
            <div style={{ fontWeight: 600 }}>Extrato da conta na cantina (Lanchei)</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 600 }}>{rotuloPeriodo}{tipoTexto}</div>
            <div>
              Gerado em {formatarData(agora, fuso)} às {formatarHora(agora, fuso)}
            </div>
          </div>
        </header>
        <div style={{ display: 'flex', justifyContent: 'space-between', margin: '4mm 0', gap: '6mm' }}>
          <div>
            <div style={{ fontSize: '12pt', fontWeight: 800 }}>{aluno.nome}</div>
            <div>
              {aluno.turma ?? 'Sem turma'} · Matrícula {aluno.matricula}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div>Saldo atual</div>
            <div style={{ fontSize: '12pt', fontWeight: 800 }}>{formatarCentavos(aluno.saldoCentavos)}</div>
          </div>
        </div>

        {tudo.isLoading && <Carregando texto="Montando o extrato…" />}
        {tudo.isError && <MensagemErro erro={tudo.error} />}
        {tudo.data && !tudo.data.completo && (
          <MensagemErro>Período com movimentos demais para uma página só. Escolha um tipo ou um mês com menos movimentos.</MensagemErro>
        )}
        {tudo.data && tudo.data.linhas.length === 0 && <p>Nenhum movimento neste período.</p>}
        {tudo.data && tudo.data.linhas.length > 0 && (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left' }}>
                <th style={celula}>Data e hora</th>
                <th style={celula}>Tipo</th>
                <th style={celula}>Descrição</th>
                <th style={{ ...celula, textAlign: 'right' }}>Valor</th>
                <th style={{ ...celula, textAlign: 'right' }}>Saldo após</th>
              </tr>
            </thead>
            <tbody>
              {tudo.data.linhas.map((l) => (
                <tr key={l.id} style={{ color: l.tipo === 'RECUSADA' ? '#555' : '#000', breakInside: 'avoid' }}>
                  <td style={{ ...celula, whiteSpace: 'nowrap' }}>
                    {formatarData(l.criadoEm, fuso)} {formatarHora(l.criadoEm, fuso)}
                  </td>
                  <td style={celula}>{ROTULO_TIPO_EXTRATO[l.tipo]}</td>
                  <td style={celula}>{descricaoDoExtrato(l)}</td>
                  <td style={{ ...celula, textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 700 }}>{valorDoExtrato(l.tipo, l.valorCentavos)}</td>
                  <td style={{ ...celula, textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {l.saldoAposCentavos === null ? '—' : formatarCentavos(l.saldoAposCentavos)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p style={{ marginTop: '5mm', fontSize: '8pt', color: '#444' }}>
          Compras recusadas aparecem para conferência e não foram cobradas. Horários no fuso da escola ({fuso}).
        </p>
      </section>
    </AreaImpressao>
  );
}

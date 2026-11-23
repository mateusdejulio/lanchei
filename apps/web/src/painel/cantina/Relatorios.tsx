// Relatórios da Cantina (etapa6 §4.6): vendas (por dia, produto, categoria
// ou operador), depósitos (bruto, taxa do Mercado Pago, líquido) e saldos em
// aberto. Cada um com tabela + gráfico de barras simples + "Baixar CSV"
// (separador ";", UTF-8 com BOM: abre direto no Excel).
//
// O gráfico é uma série só (uma cor, sem legenda) em barras HORIZONTAIS: os
// rótulos (nomes de produtos) são longos e cabem melhor na vertical. O valor
// fica escrito ao lado de cada barra; a tabela embaixo tem todos os números.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  formatarCentavos,
  hojeISO,
  inicioDoMesISO,
  type AgrupamentoVendas,
  type RelatorioDepositos,
  type RelatorioSaldos,
  type RelatorioVendas,
} from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { baixarArquivo } from '../baixar';
import { chavesCantina, useFuso } from '../consultas';
import { CabecalhoPagina, Carregando, cx, FaixaAlerta, MensagemErro, textoDoErro } from '../ui';

const ABAS = [
  { id: 'vendas', nome: 'Vendas' },
  { id: 'depositos', nome: 'Depósitos' },
  { id: 'saldos', nome: 'Saldos em aberto' },
] as const;
type Aba = (typeof ABAS)[number]['id'];

const AGRUPAMENTOS: { valor: AgrupamentoVendas; rotulo: string; coluna: string }[] = [
  { valor: 'dia', rotulo: 'Por dia', coluna: 'Dia' },
  { valor: 'produto', rotulo: 'Por produto', coluna: 'Produto' },
  { valor: 'categoria', rotulo: 'Por categoria', coluna: 'Categoria' },
  { valor: 'operador', rotulo: 'Por operador', coluna: 'Operador' },
];

/** O gráfico mostra no máximo isto de barras; a tabela mostra tudo. */
export const MAX_BARRAS = 15;

/**
 * Largura de cada barra em % da maior. Nunca 0% para valor > 0 (uma barra
 * mínima de 2% mostra que existe), e 0 continua 0.
 */
export function largurasDasBarras(valores: number[]): number[] {
  const maior = Math.max(0, ...valores);
  if (maior === 0) return valores.map(() => 0);
  return valores.map((v) => (v <= 0 ? 0 : Math.max(2, (v / maior) * 100)));
}

export function RelatoriosCantina() {
  const fuso = useFuso();
  const [aba, setAba] = useState<Aba>('vendas');
  const [de, setDe] = useState(() => inicioDoMesISO(fuso));
  const [ate, setAte] = useState(() => hojeISO(fuso));

  return (
    <>
      <CabecalhoPagina titulo="Relatórios" />
      <div role="tablist" aria-label="Relatórios" className="sem-barra -mx-4 flex gap-1.5 overflow-x-auto border-b border-borda px-4 sm:mx-0 sm:px-0">
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={a.id === aba}
            onClick={() => setAba(a.id)}
            className={`h-11 shrink-0 border-0 bg-transparent px-4 text-[15px] font-bold ${a.id === aba ? 'text-texto shadow-[inset_0_-3px_0_var(--color-marca)]' : 'text-texto-3'}`}
          >
            {a.nome}
          </button>
        ))}
      </div>

      {aba !== 'saldos' && (
        <div className="flex flex-wrap items-end gap-2.5">
          <label className={`${cx.rotulo} flex-[1_1_150px] sm:flex-[0_1_170px]`}>
            De
            <input type="date" value={de} max={ate} onChange={(e) => e.target.value && setDe(e.target.value)} className={cx.campo} />
          </label>
          <label className={`${cx.rotulo} flex-[1_1_150px] sm:flex-[0_1_170px]`}>
            Até
            <input type="date" value={ate} min={de} onChange={(e) => e.target.value && setAte(e.target.value)} className={cx.campo} />
          </label>
        </div>
      )}

      <div role="tabpanel" aria-label={ABAS.find((a) => a.id === aba)?.nome} className="flex flex-col gap-4">
        {aba === 'vendas' && <Vendas de={de} ate={ate} />}
        {aba === 'depositos' && <Depositos de={de} ate={ate} />}
        {aba === 'saldos' && <Saldos />}
      </div>
    </>
  );
}

function BotaoCsv({ rota, nome, query }: { rota: string; nome: string; query?: Record<string, string> }) {
  const [baixando, setBaixando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        disabled={baixando}
        onClick={() => {
          setBaixando(true);
          setErro(null);
          baixarArquivo(rota, nome, { ...query, formato: 'csv' })
            .catch((e: unknown) => setErro(textoDoErro(e)))
            .finally(() => setBaixando(false));
        }}
        className={`${cx.botaoSecundario} self-start`}
      >
        {baixando ? 'Baixando…' : 'Baixar CSV'}
      </button>
      {erro && <MensagemErro>{erro}</MensagemErro>}
    </>
  );
}

function Cartoes({ itens }: { itens: { rotulo: string; valor: string }[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      {itens.map((c) => (
        <div key={c.rotulo} className={`${cx.cartao} flex flex-col gap-1 p-3.5 sm:p-[18px]`}>
          <span className="text-[13px] font-semibold text-texto-3 sm:text-sm">{c.rotulo}</span>
          <span className="text-[22px] font-extrabold tracking-[-0.02em] sm:text-[26px]">{c.valor}</span>
        </div>
      ))}
    </div>
  );
}

/** Gráfico de barras horizontais: rótulo, barra e valor por linha. */
function GraficoBarras({ titulo, linhas }: { titulo: string; linhas: { rotulo: string; centavos: number; nota: string }[] }) {
  const visiveis = linhas.slice(0, MAX_BARRAS);
  const larguras = largurasDasBarras(visiveis.map((l) => l.centavos));
  return (
    <figure className={`${cx.cartao} m-0 flex flex-col gap-3 p-5`}>
      <figcaption className="text-base font-extrabold">{titulo}</figcaption>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {visiveis.map((l, i) => (
          // O "title" é a dica ao passar o mouse; no celular o valor já está escrito ao lado.
          <li key={`${l.rotulo}-${i}`} className="grid grid-cols-[minmax(80px,30%)_1fr_88px] items-center gap-3" title={`${l.rotulo}: ${formatarCentavos(l.centavos)} · ${l.nota}`}>
            <span className="truncate text-sm font-semibold text-texto-2">{l.rotulo}</span>
            <span className="h-3 rounded-r bg-neutro" aria-hidden>
              <span className="block h-3 rounded-r bg-texto-2" style={{ width: `${larguras[i]}%` }} />
            </span>
            <span className="text-right text-sm font-bold whitespace-nowrap">{formatarCentavos(l.centavos)}</span>
          </li>
        ))}
      </ul>
      {linhas.length > MAX_BARRAS && (
        <p className="m-0 text-[13px] text-texto-3">
          Mostrando as {MAX_BARRAS} primeiras de {linhas.length} linhas. A tabela abaixo tem todas.
        </p>
      )}
    </figure>
  );
}

function Tabela({ colunas, linhas, total }: { colunas: string[]; linhas: (string | number)[][]; total?: (string | number)[] }) {
  return (
    <div className={`${cx.cartao} overflow-x-auto`}>
      <table className="w-full min-w-[420px] border-collapse text-[15px]">
        <thead>
          <tr className="text-left text-[13px] text-texto-3">
            {colunas.map((c, i) => (
              <th key={c} className={`px-4 py-3 font-bold ${i > 0 ? 'text-right' : ''}`}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i} className="border-t border-neutro">
              {l.map((v, j) => (
                <td key={j} className={`px-4 py-2.5 ${j > 0 ? 'text-right whitespace-nowrap' : ''}`}>
                  {v}
                </td>
              ))}
            </tr>
          ))}
          {total && (
            <tr className="border-t-2 border-texto font-extrabold">
              {total.map((v, j) => (
                <td key={j} className={`px-4 py-2.5 ${j > 0 ? 'text-right whitespace-nowrap' : ''}`}>
                  {v}
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function Vendas({ de, ate }: { de: string; ate: string }) {
  const [agrupar, setAgrupar] = useState<AgrupamentoVendas>('dia');
  const r = useQuery({
    queryKey: [...chavesCantina.relatorio, 'vendas', de, ate, agrupar],
    queryFn: () => api.get<RelatorioVendas>('/v1/admin/relatorios/vendas', { query: { de, ate, agrupar } }),
  });
  const ag = AGRUPAMENTOS.find((a) => a.valor === agrupar)!;
  const porPedido = agrupar === 'dia' || agrupar === 'operador';

  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Agrupar">
        {AGRUPAMENTOS.map((a) => (
          <button
            key={a.valor}
            type="button"
            aria-pressed={agrupar === a.valor}
            onClick={() => setAgrupar(a.valor)}
            className={`h-10 rounded-full px-3.5 text-sm font-bold ${agrupar === a.valor ? 'bg-texto text-white' : 'border border-borda-2 bg-superficie'}`}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
      {r.isLoading && <Carregando />}
      {r.isError && <MensagemErro erro={r.error} />}
      {r.data && (
        <>
          <Cartoes
            itens={[
              { rotulo: 'Total vendido', valor: formatarCentavos(r.data.totais.totalCentavos) },
              { rotulo: 'Pedidos', valor: String(r.data.totais.pedidos) },
              { rotulo: 'Ticket médio', valor: formatarCentavos(r.data.totais.ticketMedioCentavos) },
            ]}
          />
          {r.data.linhas.length === 0 ? (
            <p className="m-0 text-[15px] text-texto-3">Nenhuma venda aprovada neste período.</p>
          ) : (
            <>
              <GraficoBarras
                titulo={`Vendas ${ag.rotulo.toLowerCase()}`}
                linhas={r.data.linhas.map((l) => ({ rotulo: l.rotulo, centavos: l.totalCentavos, nota: `${l.quantidade} ${porPedido ? 'pedidos' : 'unidades'}` }))}
              />
              <Tabela
                colunas={[ag.coluna, porPedido ? 'Pedidos' : 'Unidades', 'Total']}
                linhas={r.data.linhas.map((l) => [l.rotulo, l.quantidade, formatarCentavos(l.totalCentavos)])}
                total={['Total', porPedido ? r.data.totais.pedidos : '', formatarCentavos(r.data.totais.totalCentavos)]}
              />
            </>
          )}
          <p className="m-0 text-[13px] text-texto-3">Só entram vendas aprovadas: as recusadas não foram cobradas e as estornadas foram desfeitas.</p>
          <BotaoCsv rota="/v1/admin/relatorios/vendas" nome={`vendas-por-${agrupar}-${de}-a-${ate}.csv`} query={{ de, ate, agrupar }} />
        </>
      )}
    </>
  );
}

const dataBr = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

function Depositos({ de, ate }: { de: string; ate: string }) {
  const r = useQuery({
    queryKey: [...chavesCantina.relatorio, 'depositos', de, ate],
    queryFn: () => api.get<RelatorioDepositos>('/v1/admin/relatorios/depositos', { query: { de, ate } }),
  });
  return (
    <>
      {r.isLoading && <Carregando />}
      {r.isError && <MensagemErro erro={r.error} />}
      {r.data && (
        <>
          <Cartoes
            itens={[
              { rotulo: 'Recebido (bruto)', valor: formatarCentavos(r.data.totais.brutoCentavos) },
              { rotulo: 'Taxa do Mercado Pago', valor: formatarCentavos(r.data.totais.taxaCentavos) },
              { rotulo: 'Líquido', valor: formatarCentavos(r.data.totais.liquidoCentavos) },
              { rotulo: 'Pix', valor: String(r.data.totais.quantidade) },
            ]}
          />
          {r.data.devolvidos.quantidade > 0 && (
            <FaixaAlerta>
              {r.data.devolvidos.quantidade === 1 ? '1 Pix foi devolvido' : `${r.data.devolvidos.quantidade} Pix foram devolvidos`} pelo banco do pagador
              depois de creditado ({formatarCentavos(r.data.devolvidos.centavos)}). Confira o saldo dos alunos e, se preciso, faça um ajuste.
            </FaixaAlerta>
          )}
          {r.data.linhas.length === 0 ? (
            <p className="m-0 text-[15px] text-texto-3">Nenhum depósito neste período.</p>
          ) : (
            <>
              <GraficoBarras
                titulo="Depósitos por dia (bruto)"
                linhas={r.data.linhas.map((l) => ({ rotulo: dataBr(l.data), centavos: l.brutoCentavos, nota: `${l.quantidade} Pix` }))}
              />
              <Tabela
                colunas={['Dia', 'Pix', 'Bruto', 'Taxa', 'Líquido']}
                linhas={r.data.linhas.map((l) => [dataBr(l.data), l.quantidade, formatarCentavos(l.brutoCentavos), formatarCentavos(l.taxaCentavos), formatarCentavos(l.liquidoCentavos)])}
                total={[
                  'Total',
                  r.data.totais.quantidade,
                  formatarCentavos(r.data.totais.brutoCentavos),
                  formatarCentavos(r.data.totais.taxaCentavos),
                  formatarCentavos(r.data.totais.liquidoCentavos),
                ]}
              />
            </>
          )}
          <p className="m-0 text-[13px] text-texto-3">O bruto é o que foi creditado aos alunos; a taxa do Mercado Pago fica com a cantina.</p>
          <BotaoCsv rota="/v1/admin/relatorios/depositos" nome={`depositos-${de}-a-${ate}.csv`} query={{ de, ate }} />
        </>
      )}
    </>
  );
}

function Saldos() {
  const r = useQuery({ queryKey: [...chavesCantina.relatorio, 'saldos'], queryFn: () => api.get<RelatorioSaldos>('/v1/admin/relatorios/saldos') });
  return (
    <>
      {r.isLoading && <Carregando />}
      {r.isError && <MensagemErro erro={r.error} />}
      {r.data && (
        <>
          <Cartoes
            itens={[
              { rotulo: 'Total em saldos', valor: formatarCentavos(r.data.totalCentavos) },
              { rotulo: 'Alunos com saldo', valor: String(r.data.contasComSaldo) },
              { rotulo: 'Maior saldo', valor: formatarCentavos(r.data.maiorSaldoCentavos) },
            ]}
          />
          <p className="m-0 text-[15px] leading-snug text-texto-2">
            É o dinheiro que os pais já pagaram e que ainda não virou lanche: a cantina "deve" esse valor em consumo (ou em reembolso, se o aluno sair).
          </p>
          <p className="m-0 text-[13px] text-texto-3">O CSV traz o saldo de cada aluno (dados pessoais): o download fica registrado na auditoria.</p>
          <BotaoCsv rota="/v1/admin/relatorios/saldos" nome="saldos-em-aberto.csv" />
        </>
      )}
    </>
  );
}

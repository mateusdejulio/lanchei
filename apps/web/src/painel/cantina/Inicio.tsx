// Início da Cantina (etapa6 §4.1; canvas "Cantina · Início", computador e
// celular): os números de HOJE no fuso da escola, os alertas que pedem ação,
// as recusas por motivo e o estoque baixo.
import { useState } from 'react';
import { Link } from 'react-router';
import { formatarCentavos, formatarDiaPorExtenso, type AlertaCantina, type ItemEstoque } from '@lanchei/shared';
import { useSessao } from '../../compartilhado/sessao';
import { useFuso, useResumo } from '../consultas';
import { ModalMovimentoEstoque } from '../compartilhado/ModalMovimentoEstoque';
import { maiusculaInicial, ROTULO_MOTIVO } from '../textos';
import { CabecalhoPagina, Carregando, cx, FaixaAlerta, MensagemErro } from '../ui';

/** Para onde leva o "Ver detalhes" de cada alerta. */
const DESTINO_ALERTA: Partial<Record<AlertaCantina['tipo'], { rota: string; texto: string }>> = {
  MP_DESCONECTADO: { rota: 'configuracoes', texto: 'Conectar' },
  MP_EXPIRANDO: { rota: 'configuracoes', texto: 'Ver detalhes' },
  DEPOSITO_DEVOLVIDO: { rota: 'relatorios', texto: 'Ver detalhes' },
  DEPOSITO_VALOR_DIVERGENTE: { rota: 'relatorios', texto: 'Ver detalhes' },
  ENCERRADO_COM_SALDO: { rota: 'alunos', texto: 'Ver alunos' },
};

/** Texto do alerta com a quantidade na frente quando faz sentido ("1 Pix foi devolvido..."). */
export function textoAlerta(a: AlertaCantina): string {
  const n = a.quantidade ?? 0;
  if (a.tipo === 'DEPOSITO_DEVOLVIDO') {
    return n === 1
      ? '1 Pix foi devolvido pelo banco do pagador depois de creditado. Verifique o saldo do aluno.'
      : `${n} Pix foram devolvidos pelos bancos dos pagadores depois de creditados. Verifique o saldo dos alunos.`;
  }
  return a.mensagem;
}

export function InicioCantina() {
  const fuso = useFuso();
  const { usuario } = useSessao();
  const resumo = useResumo();
  const [entrada, setEntrada] = useState<ItemEstoque | null>(null);
  const r = resumo.data;

  const recusas = r?.recusasPorMotivo.reduce((s, x) => s + x.quantidade, 0) ?? 0;
  const maiorRecusa = Math.max(1, ...(r?.recusasPorMotivo.map((x) => x.quantidade) ?? []));
  const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

  // Computador: 4 cartões com uma nota embaixo. Celular: 2×2, só o número (canvas).
  const cartoes = r
    ? [
        { rotulo: 'Vendas', valor: formatarCentavos(r.vendas.totalCentavos), nota: plural(r.vendas.pedidos, 'pedido', 'pedidos') },
        { rotulo: 'Ticket médio', valor: formatarCentavos(r.vendas.ticketMedioCentavos), nota: 'por pedido aprovado' },
        { rotulo: 'Depósitos recebidos', valor: formatarCentavos(r.depositos.totalCentavos), nota: plural(r.depositos.quantidade, 'Pix confirmado', 'Pix confirmados') },
        { rotulo: 'Compras recusadas', valor: String(recusas), nota: recusas > 0 ? 'detalhes abaixo' : 'nenhuma hoje' },
      ]
    : [];
  const cartoesCelular = r
    ? [
        { rotulo: 'Vendas', valor: formatarCentavos(r.vendas.totalCentavos) },
        { rotulo: 'Pedidos', valor: String(r.vendas.pedidos) },
        { rotulo: 'Depósitos', valor: formatarCentavos(r.depositos.totalCentavos) },
        { rotulo: 'Recusas', valor: String(recusas) },
      ]
    : [];

  return (
    <>
      <CabecalhoPagina
        titulo="Hoje na cantina"
        sobretitulo={maiusculaInicial(formatarDiaPorExtenso(new Date(), fuso))}
        direita={<span className="hidden text-sm font-semibold text-texto-3 sm:inline">{usuario?.escola?.nome}</span>}
      />

      {resumo.isError && <MensagemErro erro={resumo.error} />}
      {resumo.isLoading && <Carregando />}

      {r && r.alertas.length > 0 && (
        <section aria-label="Alertas" className="flex flex-col gap-2">
          {r.alertas.map((a) => {
            const destino = DESTINO_ALERTA[a.tipo];
            return (
              <FaixaAlerta
                key={a.tipo}
                acao={
                  destino && (
                    <Link to={destino.rota} className="text-[15px] font-bold text-alerta-texto">
                      {destino.texto}
                    </Link>
                  )
                }
              >
                {textoAlerta(a)}
              </FaixaAlerta>
            );
          })}
        </section>
      )}

      {r && (
        <>
          <section aria-label="Resumo" className="hidden gap-3 sm:grid sm:grid-cols-2 lg:grid-cols-4">
            {cartoes.map((c) => (
              <div key={c.rotulo} className={`${cx.cartao} flex flex-col gap-1.5 p-[18px]`}>
                <span className="text-sm font-semibold text-texto-3">{c.rotulo}</span>
                <span className="text-[28px] font-extrabold tracking-[-0.02em]">{c.valor}</span>
                <span className="text-[13px] font-semibold text-texto-3">{c.nota}</span>
              </div>
            ))}
          </section>
          <section aria-label="Resumo" className="grid grid-cols-2 gap-2.5 sm:hidden">
            {cartoesCelular.map((c) => (
              <div key={c.rotulo} className="flex flex-col gap-1 rounded-[14px] border border-borda bg-superficie p-3.5">
                <span className="text-[13px] font-semibold text-texto-3">{c.rotulo}</span>
                <span className="text-[22px] font-extrabold">{c.valor}</span>
              </div>
            ))}
          </section>

          <div className="grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(320px,1fr))]">
            {/* No celular o estoque vem primeiro (canvas); no computador, as recusas. */}
            <section className={`${cx.cartao} order-2 flex flex-col gap-3.5 p-5 sm:order-1`}>
              <h2 className="m-0 text-lg font-extrabold">Recusas de hoje por motivo</h2>
              {r.recusasPorMotivo.length === 0 ? (
                <p className="m-0 text-[15px] text-texto-3">Nenhuma compra recusada hoje.</p>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
                  {r.recusasPorMotivo.map((x) => (
                    <li key={x.motivo} className="flex flex-col gap-1.5">
                      <div className="flex justify-between text-[15px] font-semibold">
                        <span>{ROTULO_MOTIVO[x.motivo] ?? x.motivo}</span>
                        <span>{x.quantidade}</span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-neutro" aria-hidden>
                        <div className="h-2.5 rounded-full bg-texto-2" style={{ width: `${Math.max(4, (x.quantidade / maiorRecusa) * 100)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <p className="m-0 text-[13px] text-texto-3">Muitas recusas por saldo indicam que vale lembrar os pais de recarregar.</p>
            </section>

            <section className={`${cx.cartao} order-1 flex flex-col gap-2.5 p-4 sm:order-2 sm:p-5`}>
              <div className="flex items-baseline justify-between">
                <h2 className="m-0 text-base font-extrabold sm:text-lg">Estoque baixo</h2>
                <Link to="estoque" className={`${cx.link} hidden text-sm sm:inline`}>
                  Ver estoque
                </Link>
              </div>
              {r.estoqueBaixo.length === 0 ? (
                <p className="m-0 text-[15px] text-texto-3">Nenhum produto abaixo do mínimo.</p>
              ) : (
                <ul className="m-0 flex list-none flex-col p-0">
                  {r.estoqueBaixo.map((p) => (
                    <li key={p.id} className="flex min-h-11 items-center gap-3 border-t border-neutro py-1 sm:py-2.5">
                      <span className="grow text-[15px] font-semibold">{p.nome}</span>
                      <span
                        className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold sm:text-[13px] ${
                          p.estoqueAtual <= 0 ? 'bg-erro-suave text-erro-texto' : 'bg-aviso text-aviso-texto'
                        }`}
                      >
                        {p.estoqueAtual <= 0 ? 'Esgotado' : `Restam ${p.estoqueAtual}`}
                      </span>
                      <button type="button" onClick={() => setEntrada(p)} className={`${cx.botaoLinha} max-sm:hidden`}>
                        Lançar entrada
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}

      {entrada && <ModalMovimentoEstoque produto={entrada} tipo="ENTRADA" aoFechar={() => setEntrada(null)} />}
    </>
  );
}

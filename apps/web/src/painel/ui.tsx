// Peças visuais do painel (canvas "Lanchei — Painel admin"). As classes
// ficam aqui num lugar só para todas as telas terem a mesma cara: botões de
// 44 px (alvo de toque), cantos de 12/16 px, bordas #E2E5DD.
import type { ReactNode } from 'react';
import { ehErroApi } from '@lanchei/shared';
import { useDefinirTitulo } from './layout/titulo';

export const cx = {
  botaoPrimario:
    'inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-texto px-4 text-[15px] font-bold text-white disabled:opacity-40',
  botaoSecundario:
    'inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-borda-2 bg-superficie px-4 text-[15px] font-bold text-texto disabled:opacity-40',
  botaoPerigo:
    'inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-recusado px-4 text-[15px] font-bold text-white disabled:opacity-40',
  /** Botão pequeno dentro de listas ("Lançar entrada", "Reenviar"). */
  botaoLinha:
    'inline-flex h-10 shrink-0 items-center justify-center rounded-[10px] border border-borda-2 bg-superficie px-3.5 text-sm font-bold text-texto disabled:opacity-40',
  campo:
    'h-11 w-full rounded-xl border border-borda-tracejada bg-superficie px-3.5 text-[15px] font-medium text-texto placeholder:text-texto-3',
  rotulo: 'flex flex-col gap-1 text-[13px] font-bold text-texto-2',
  cartao: 'rounded-2xl border border-borda bg-superficie',
  link: 'font-bold text-diretoria hover:text-diretoria-escuro',
};

type Tom = 'ok' | 'aviso' | 'erro' | 'neutro' | 'info';
const TONS: Record<Tom, string> = {
  ok: 'bg-aprovado-suave text-aprovado-texto',
  aviso: 'bg-aviso text-aviso-texto',
  erro: 'bg-erro-suave text-erro-texto',
  neutro: 'bg-neutro text-texto-2',
  info: 'bg-diretoria-suave text-diretoria-escuro',
};

export function Selo({ tom, children }: { tom: Tom; children: ReactNode }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-bold ${TONS[tom]}`}>{children}</span>;
}

/**
 * Título da página. No computador aparece aqui (h1 grande); no celular o
 * título vai para a barra do topo (o layout cuida disso), então este bloco some.
 * As ações (`direita`) aparecem nos dois.
 */
export function CabecalhoPagina({
  titulo,
  tituloCelular,
  sobretitulo,
  direita,
}: {
  titulo: string;
  tituloCelular?: string;
  sobretitulo?: ReactNode;
  direita?: ReactNode;
}) {
  useDefinirTitulo(tituloCelular ?? titulo);
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="hidden sm:block">
        {sobretitulo && <p className="m-0 text-sm font-semibold text-texto-3">{sobretitulo}</p>}
        <h1 className="m-0 mt-0.5 text-[30px] font-extrabold tracking-[-0.02em]">{titulo}</h1>
      </div>
      {direita}
    </div>
  );
}

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <p role="status" className="m-0 py-6 text-[15px] font-semibold text-texto-3">
      {texto}
    </p>
  );
}

/** Mensagem do erro da API (ou de rede) para mostrar à pessoa. */
export function textoDoErro(e: unknown, padrao = 'Sem conexão com o servidor. Tente de novo.'): string {
  return ehErroApi(e) ? e.message : padrao;
}

export function MensagemErro({ erro, children }: { erro?: unknown; children?: ReactNode }) {
  return (
    <p role="alert" className="m-0 rounded-xl bg-recusado-suave px-4 py-2.5 text-[15px] font-semibold text-recusado">
      {children ?? textoDoErro(erro)}
    </p>
  );
}

export function MensagemOk({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="m-0 rounded-xl bg-aprovado-suave px-4 py-2.5 text-[15px] font-semibold text-aprovado-texto">
      {children}
    </p>
  );
}

/** Faixa amarela de alerta (início da Cantina). */
export function FaixaAlerta({ children, acao }: { children: ReactNode; acao?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-aviso px-4 py-3.5 text-alerta-texto">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
        <path d="M12 3l9 16H3z" />
        <path d="M12 10v4" />
        <path d="M12 17h.01" />
      </svg>
      <span className="min-w-0 flex-[1_1_240px] text-sm font-semibold leading-snug sm:text-[15px]">{children}</span>
      {acao}
    </div>
  );
}

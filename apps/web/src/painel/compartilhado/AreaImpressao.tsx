// Tela de impressão por cima do painel (carteirinhas e extrato).
//
// Fica FORA do #raiz (createPortal no <body>): na impressão, o CSS esconde o
// #raiz inteiro e só esta área vai para o papel. A barra de cima (botões) tem
// a classe nao-imprimir.
//
// Por que não uma rota (/imprimir)? Porque o conteúdo do QR só existe na
// memória desta página. Passar por uma rota guardaria o QR no histórico do
// navegador (history.state sobrevive ao recarregar a página).
import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../ui';

interface Props {
  titulo: string;
  aviso?: ReactNode;
  aoFechar: () => void;
  /** Botão de imprimir desligado enquanto carrega. */
  pronto?: boolean;
  children: ReactNode;
}

export function AreaImpressao({ titulo, aviso, aoFechar, pronto = true, children }: Props) {
  // O painel por baixo não deve rolar junto.
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = antes;
    };
  }, []);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={titulo} className="area-impressao painel fixed inset-0 z-50 overflow-y-auto bg-neutro-2 text-texto">
      <div className="nao-imprimir sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-borda bg-superficie px-4 py-3 sm:px-6">
        <h1 className="m-0 grow text-lg font-extrabold">{titulo}</h1>
        <button type="button" onClick={() => window.print()} disabled={!pronto} className={cx.botaoPrimario}>
          Imprimir ou salvar PDF
        </button>
        <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
          Fechar
        </button>
        {aviso && <div className="basis-full">{aviso}</div>}
      </div>
      <div className="flex flex-col items-center gap-6 overflow-x-auto px-4 py-6 print:block print:p-0">{children}</div>
    </div>,
    document.body,
  );
}

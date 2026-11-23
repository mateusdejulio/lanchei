// Campo de dinheiro do painel (etapa6 §8): a pessoa digita em reais
// ("12,50"), e o componente entrega CENTAVOS INTEIROS (1250) para quem usa.
//
// Por que não a digitação "de maquininha" do caixa (cada dígito empurra os
// outros)? No painel a pessoa também COLA valores (de uma planilha, de um
// e-mail: "R$ 1.234,56", "12.50"), e corrige no meio do número com o mouse.
// O texto fica livre e a conversão é feita por textoParaCentavos(), que olha
// os dígitos e nunca passa por número decimal (nada de parseFloat).
import { useId, useState } from 'react';
import { centavosParaTexto, formatarCentavos, textoParaCentavos } from '@lanchei/shared';
import { cx } from '../ui';

export interface Limites {
  /** Em centavos. */
  min?: number | undefined;
  max?: number | undefined;
}

/**
 * Lê o que está no campo. Função pura (testada à parte).
 * `centavos` só vem preenchido quando o valor é válido E está dentro dos limites;
 * `erro` explica o problema em português. Campo vazio: os dois nulos.
 */
export function lerValorEmReais(texto: string, limites: Limites = {}): { centavos: number | null; erro: string | null } {
  if (texto.trim() === '') return { centavos: null, erro: null };
  const c = textoParaCentavos(texto);
  if (c === null || c < 0) return { centavos: null, erro: 'Valor inválido. Use vírgula para os centavos, como em 12,50.' };
  if (limites.min !== undefined && c < limites.min) return { centavos: null, erro: `O mínimo é ${formatarCentavos(limites.min)}.` };
  if (limites.max !== undefined && c > limites.max) return { centavos: null, erro: `O máximo é ${formatarCentavos(limites.max)}.` };
  return { centavos: c, erro: null };
}

interface Props extends Limites {
  rotulo: string;
  /** Valor inicial em centavos (null = vazio). Depois disso o campo é dono do texto. */
  inicial?: number | null;
  /** Chamado a cada mudança: centavos válidos, ou null (vazio, inválido ou fora dos limites). */
  aoMudar: (centavos: number | null) => void;
  dica?: string;
  autoFocus?: boolean;
  className?: string;
}

export function CampoDinheiro({ rotulo, inicial = null, aoMudar, min, max, dica, autoFocus, className = '' }: Props) {
  const id = useId();
  const [texto, setTexto] = useState(inicial === null ? '' : centavosParaTexto(inicial));
  // O erro só aparece depois que a pessoa sai do campo (ou já tinha saído uma vez):
  // não faz sentido gritar "valor inválido" no meio da digitação.
  const [tocado, setTocado] = useState(false);
  const { erro } = lerValorEmReais(texto, { min, max });
  const mostrarErro = tocado && erro !== null;

  const mudar = (novo: string) => {
    setTexto(novo);
    aoMudar(lerValorEmReais(novo, { min, max }).centavos);
  };

  return (
    <div className={`${cx.rotulo} ${className}`}>
      <label htmlFor={id}>{rotulo}</label>
      <div className="relative">
        <span aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[15px] font-semibold text-texto-3">
          R$
        </span>
        <input
          id={id}
          autoFocus={autoFocus}
          // "decimal": no celular, o teclado numérico com vírgula.
          inputMode="decimal"
          autoComplete="off"
          value={texto}
          placeholder="0,00"
          aria-invalid={mostrarErro}
          aria-describedby={mostrarErro || dica ? `${id}-nota` : undefined}
          // Só o que pode fazer parte de um valor (o "R$" colado some aqui).
          onChange={(e) => mudar(e.target.value.replace(/[^\d.,]/g, '').slice(0, 16))}
          onBlur={() => {
            setTocado(true);
            // "12,5" → "12,50"; "1234" → "1.234,00": a pessoa vê o valor que vai valer.
            const c = textoParaCentavos(texto);
            if (c !== null && c >= 0) setTexto(centavosParaTexto(c));
          }}
          className={`${cx.campo} pl-11 ${mostrarErro ? 'border-recusado' : ''}`}
        />
      </div>
      {(mostrarErro || dica) && (
        <span id={`${id}-nota`} role={mostrarErro ? 'alert' : undefined} className={`text-[13px] font-semibold ${mostrarErro ? 'text-recusado' : 'text-texto-3'}`}>
          {mostrarErro ? erro : dica}
        </span>
      )}
    </div>
  );
}

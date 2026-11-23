// Ícones em SVG inline (traço), os mesmos do mockup. Sem biblioteca de ícones.
// Decorativos (aria-hidden): o texto ao lado, ou o aria-label do botão, é que diz o que são.
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { tamanho?: number };
const base = ({ tamanho = 20, ...p }: P) => ({
  width: tamanho,
  height: tamanho,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  ...p,
});

export const IconeLogo = (p: P) => (
  <svg {...base({ strokeWidth: 2.2, ...p })}>
    <path d="M4 11h16" />
    <path d="M5 11a7 7 0 0 1 14 0" />
    <path d="M4 15h16l-1.5 4h-13z" />
  </svg>
);

export const IconeTrocarCamera = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <path d="M3 7h3l2-3h8l2 3h3v12H3z" />
    <path d="M9 13a3 3 0 0 0 5.2 2" />
    <path d="M15 11a3 3 0 0 0-5.2-2" />
  </svg>
);

export const IconeLanterna = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <path d="M8 2h8l-1 6H9z" />
    <path d="M9 8v12a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2V8" />
    <path d="M12 12v3" />
  </svg>
);

export const IconeCheck = (p: P) => (
  <svg {...base({ strokeWidth: 3, ...p })}>
    <path d="M5 12l5 5 9-10" />
  </svg>
);

export const IconeAprovado = (p: P) => (
  <svg {...base({ strokeWidth: 2.6, ...p })}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

export const IconeX = (p: P) => (
  <svg {...base({ strokeWidth: 2.4, ...p })}>
    <path d="M6 6l12 12" />
    <path d="M18 6L6 18" />
  </svg>
);

export const IconeCadeado = (p: P) => (
  <svg {...base({ strokeWidth: 2.4, ...p })}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

export const IconeAlerta = (p: P) => (
  <svg {...base({ strokeWidth: 2.4, ...p })}>
    <path d="M12 3l10 18H2z" />
    <path d="M12 10v5" />
    <path d="M12 18h.01" />
  </svg>
);

export const IconeVoltar = (p: P) => (
  <svg {...base({ strokeWidth: 2.4, ...p })}>
    <path d="M15 18l-6-6 6-6" />
  </svg>
);

export const IconeApagar = (p: P) => (
  <svg {...base({ strokeWidth: 2.2, ...p })}>
    <path d="M21 5H9l-6 7 6 7h12z" />
    <path d="M17 9l-6 6" />
    <path d="M11 9l6 6" />
  </svg>
);

// ---------------------------------------------------------------- painel (menu)
export const IconeEscola = (p: P) => (
  <svg {...base({ strokeWidth: 2.2, ...p })}>
    <path d="M3 9l9-5 9 5-9 5z" />
    <path d="M7 11v5c3 2 7 2 10 0v-5" />
  </svg>
);

export const IconeInicio = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <path d="M3 11l9-7 9 7" />
    <path d="M5 10v10h14V10" />
  </svg>
);

export const IconeRecibo = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
    <path d="M9 8h6" />
    <path d="M9 12h6" />
  </svg>
);

export const IconeEtiqueta = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <path d="M3 12V4h8l10 10-8 8z" />
    <path d="M7.5 7.5h.01" />
  </svg>
);

export const IconeCaixaEstoque = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <path d="M3 7l9-4 9 4v10l-9 4-9-4z" />
    <path d="M3 7l9 4 9-4" />
    <path d="M12 11v10" />
  </svg>
);

export const IconePessoas = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
    <path d="M16 4.5a3.5 3.5 0 0 1 0 7" />
    <path d="M18 14a6.5 6.5 0 0 1 3.5 6" />
  </svg>
);

export const IconeGrafico = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <path d="M4 20V10" />
    <path d="M10 20V4" />
    <path d="M16 20v-7" />
    <path d="M22 20H2" />
  </svg>
);

export const IconeCracha = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);

export const IconeEngrenagem = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" />
  </svg>
);

export const IconeGrade = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </svg>
);

export const IconeCartao = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <rect x="2" y="5" width="20" height="14" rx="2" />
    <circle cx="8" cy="12" r="2" />
    <path d="M13 10h5M13 14h3" />
  </svg>
);

export const IconePredio = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <path d="M4 21V5l8-3 8 3v16" />
    <path d="M2 21h20" />
    <path d="M9 21v-5h6v5" />
    <path d="M9 8h.01M15 8h.01M9 12h.01M15 12h.01" />
  </svg>
);

export const IconeMais = (p: P) => (
  <svg {...base({ strokeWidth: 2.6, ...p })}>
    <path d="M5 12h.01M12 12h.01M19 12h.01" />
  </svg>
);

export const IconeSair = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <path d="M15 4h4v16h-4" />
    <path d="M10 8l-4 4 4 4" />
    <path d="M6 12h10" />
  </svg>
);

export const IconeCamera = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <path d="M3 7h3l2-3h8l2 3h3v12H3z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);

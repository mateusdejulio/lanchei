// Datas no front. A API manda tudo em UTC (ISO 8601, "2026-11-05T19:30:00.000Z").
// Para mostrar, convertemos para o fuso DA ESCOLA (não o do aparelho): uma
// compra das 12:30 em São Paulo aparece 12:30 mesmo que o pai esteja viajando.
//
// Usamos só o Intl do próprio navegador (nenhuma biblioteca): menos código
// para os pais baixarem.

export const FUSO_PADRAO = 'America/Sao_Paulo';

type Entrada = string | Date;
const comoData = (d: Entrada) => (d instanceof Date ? d : new Date(d));

const cacheFormatadores = new Map<string, Intl.DateTimeFormat>();
function formatador(fuso: string, opcoes: Intl.DateTimeFormatOptions) {
  const chave = `${fuso}|${JSON.stringify(opcoes)}`;
  let f = cacheFormatadores.get(chave);
  if (!f) {
    f = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, ...opcoes });
    cacheFormatadores.set(chave, f);
  }
  return f;
}

/** "05/11/2026" */
export const formatarData = (d: Entrada, fuso = FUSO_PADRAO) =>
  formatador(fuso, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(comoData(d));

/** "12:30" */
export const formatarHora = (d: Entrada, fuso = FUSO_PADRAO) =>
  formatador(fuso, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(comoData(d));

/** "05/11 às 12:30" (avisos e listas) */
export const formatarDataHoraCurta = (d: Entrada, fuso = FUSO_PADRAO) =>
  `${formatador(fuso, { day: '2-digit', month: '2-digit' }).format(comoData(d))} às ${formatarHora(d, fuso)}`;

/** "quinta-feira, 5 de novembro" (cabeçalho do extrato agrupado por dia) */
export const formatarDiaPorExtenso = (d: Entrada, fuso = FUSO_PADRAO) =>
  formatador(fuso, { weekday: 'long', day: 'numeric', month: 'long' }).format(comoData(d));

/** Instante → "AAAA-MM-DD" no fuso da escola (o formato que a API aceita em ?de=&ate=). */
export function dataISO(d: Entrada, fuso = FUSO_PADRAO): string {
  const partes = formatador(fuso, { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(comoData(d));
  const v = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  return `${v('year')}-${v('month')}-${v('day')}`;
}

/** Hoje no fuso da escola, "AAAA-MM-DD". */
export const hojeISO = (fuso = FUSO_PADRAO, agora = new Date()) => dataISO(agora, fuso);

/** Primeiro dia do mês de hoje (padrão do filtro "período" no painel). */
export const inicioDoMesISO = (fuso = FUSO_PADRAO, agora = new Date()) => `${hojeISO(fuso, agora).slice(0, 8)}01`;

/** Instante → "AAAA-MM-DDTHH:MM" no fuso da escola (valor de um <input type="datetime-local">). */
export function dataHoraLocalISO(d: Entrada, fuso = FUSO_PADRAO): string {
  const partes = formatador(fuso, {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(comoData(d));
  const v = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  return `${v('year')}-${v('month')}-${v('day')}T${v('hour')}:${v('minute')}`;
}

/** Diferença, em minutos, entre o relógio do fuso e o UTC naquele instante (São Paulo: -180). */
function deslocamentoMinutos(instante: number, fuso: string): number {
  const [data, hora] = dataHoraLocalISO(new Date(instante), fuso).split('T') as [string, string];
  const [a, m, d] = data.split('-').map(Number) as [number, number, number];
  const [h, min] = hora.split(':').map(Number) as [number, number];
  // Segundos ficam de fora da comparação: os fusos do Brasil são de horas inteiras.
  return Math.round((Date.UTC(a, m - 1, d, h, min) - Math.floor(instante / 60_000) * 60_000) / 60_000);
}

/**
 * "AAAA-MM-DDTHH:MM" lido no relógio DA ESCOLA → ISO 8601 em UTC ("...Z").
 * Ex.: a venda manual "aconteceu às 12:30" no horário da escola, mesmo que o
 * computador da cantina esteja com outro fuso configurado.
 * Devolve null se o texto não for uma data e hora válida.
 */
export function dataHoraNaEscolaParaISO(texto: string, fuso = FUSO_PADRAO): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(texto);
  if (!m) return null;
  const [a, mes, d, h, min] = m.slice(1).map(Number) as [number, number, number, number, number];
  const comoUtc = Date.UTC(a, mes - 1, d, h, min);
  if (new Date(comoUtc).getUTCDate() !== d || h > 23 || min > 59) return null; // 31/02, 25:00...
  // 1ª estimativa com o deslocamento daquele instante; a 2ª corrige quando a
  // estimativa caiu do outro lado de uma mudança de horário de verão.
  let instante = comoUtc - deslocamentoMinutos(comoUtc, fuso) * 60_000;
  instante = comoUtc - deslocamentoMinutos(instante, fuso) * 60_000;
  return new Date(instante).toISOString();
}

/**
 * Segundos que faltam até um instante (contagem regressiva do Pix).
 * Nunca negativo; o arredondamento para cima evita mostrar "0:00" um segundo antes da hora.
 */
export function segundosAte(fim: Entrada, agora = new Date()): number {
  return Math.max(0, Math.ceil((comoData(fim).getTime() - agora.getTime()) / 1000));
}

/** 754 → "12:34" (minutos:segundos) */
export function formatarContagem(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

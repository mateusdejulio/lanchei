// Filtro "Período" do histórico: os meses, do atual para trás.
// Tudo em texto "AAAA-MM-DD" (o formato que a API aceita), sem Date: assim o
// fuso do aparelho não muda o mês (o "hoje" já vem no fuso da escola).

const NOMES_MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export interface Mes {
  /** "2026-11" */
  valor: string;
  /** "Novembro de 2026" */
  rotulo: string;
  de: string;
  ate: string;
}

/** Último dia do mês (mes de 1 a 12). Fevereiro de ano bissexto = 29. */
export function ultimoDia(ano: number, mes: number): number {
  // Dia 0 do mês seguinte = último dia deste (em UTC, sem fuso no meio).
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

export function mesDe(ano: number, mes: number): Mes {
  const mm = String(mes).padStart(2, '0');
  return {
    valor: `${ano}-${mm}`,
    rotulo: `${NOMES_MES[mes - 1]} de ${ano}`,
    de: `${ano}-${mm}-01`,
    ate: `${ano}-${mm}-${String(ultimoDia(ano, mes)).padStart(2, '0')}`,
  };
}

/** Os últimos `quantidade` meses a partir de `hoje` ("AAAA-MM-DD"), o atual primeiro. */
export function ultimosMeses(hoje: string, quantidade = 12): Mes[] {
  let ano = Number(hoje.slice(0, 4));
  let mes = Number(hoje.slice(5, 7));
  const meses: Mes[] = [];
  for (let i = 0; i < quantidade; i++) {
    meses.push(mesDe(ano, mes));
    mes--;
    if (mes === 0) {
      mes = 12;
      ano--;
    }
  }
  return meses;
}

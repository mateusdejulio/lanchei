// Fusos horários do Brasil (nomes IANA, os que a API valida). O fuso da
// escola decide o que é "hoje": limite diário, resumo do dia, extratos.
// Lista curta e explicada em vez de todos os fusos do mundo: a secretaria
// reconhece o estado, não "America/Araguaina".
export const FUSOS_BRASIL: { valor: string; rotulo: string }[] = [
  { valor: 'America/Sao_Paulo', rotulo: 'Brasília: SP, RJ, MG, ES, GO, DF, PR, SC, RS' },
  { valor: 'America/Bahia', rotulo: 'Bahia' },
  { valor: 'America/Fortaleza', rotulo: 'CE, MA, PI, RN, PB' },
  { valor: 'America/Recife', rotulo: 'Pernambuco' },
  { valor: 'America/Maceio', rotulo: 'Alagoas e Sergipe' },
  { valor: 'America/Belem', rotulo: 'Pará (leste) e Amapá' },
  { valor: 'America/Santarem', rotulo: 'Pará (oeste)' },
  { valor: 'America/Araguaina', rotulo: 'Tocantins' },
  { valor: 'America/Cuiaba', rotulo: 'Mato Grosso (1 h a menos)' },
  { valor: 'America/Campo_Grande', rotulo: 'Mato Grosso do Sul (1 h a menos)' },
  { valor: 'America/Manaus', rotulo: 'Amazonas (1 h a menos)' },
  { valor: 'America/Porto_Velho', rotulo: 'Rondônia (1 h a menos)' },
  { valor: 'America/Boa_Vista', rotulo: 'Roraima (1 h a menos)' },
  { valor: 'America/Rio_Branco', rotulo: 'Acre (2 h a menos)' },
  { valor: 'America/Noronha', rotulo: 'Fernando de Noronha (1 h a mais)' },
];

/** Opções do <select>, garantindo que o fuso atual apareça mesmo se não estiver na lista. */
export function opcoesDeFuso(atual: string) {
  return FUSOS_BRASIL.some((f) => f.valor === atual) ? FUSOS_BRASIL : [{ valor: atual, rotulo: atual }, ...FUSOS_BRASIL];
}

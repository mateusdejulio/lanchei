// Importar alunos pela planilha (etapa6 §5.2), assistente em 3 passos:
//   1. baixar o modelo e escolher o arquivo CSV;
//   2. SIMULAÇÃO (?simular=true): a API valida tudo e não grava nada.
//      Mostra quantos alunos são válidos, os erros por linha (a mesma linha
//      que a secretaria vê no Excel) e as turmas que serão criadas;
//   3. confirmar: a API valida DE NOVO e grava tudo numa transação (entra
//      tudo ou nada). Os responsáveis recebem o convite por e-mail.
// O arquivo fica guardado no navegador entre os passos 2 e 3: o mesmo
// arquivo que foi simulado é o que vai ser importado.
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { ehErroApi, type RelatorioImportacao, type ResultadoImportacao } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { baixarArquivo } from '../baixar';
import { chavesPainel } from '../consultas';
import { useDefinirTitulo } from '../layout/titulo';
import { Carregando, cx, MensagemErro, MensagemOk, textoDoErro } from '../ui';

/** Limite do upload na API (middlewares/upload.ts). */
const TAMANHO_MAX = 2 * 1024 * 1024;

type Passo = { n: 1 } | { n: 2; arquivo: File; relatorio: RelatorioImportacao } | { n: 3; resultado: ResultadoImportacao };

/** Erros agrupados por linha, em ordem (uma linha pode ter vários campos errados). */
export function errosPorLinha(erros: RelatorioImportacao['erros']): { linha: number; problemas: string[] }[] {
  const mapa = new Map<number, string[]>();
  for (const e of erros) mapa.set(e.linha, [...(mapa.get(e.linha) ?? []), e.campo ? `${e.campo}: ${e.mensagem}` : e.mensagem]);
  return [...mapa].sort(([a], [b]) => a - b).map(([linha, problemas]) => ({ linha, problemas }));
}

const enviar = (arquivo: File, simular: boolean) => {
  const form = new FormData();
  form.append('arquivo', arquivo);
  return api.post<RelatorioImportacao | ResultadoImportacao>('/v1/admin/alunos/importar', form, { query: simular ? { simular: true } : undefined, timeoutMs: 120_000 });
};

export function ImportarCsv() {
  useDefinirTitulo('Importar planilha');
  const qc = useQueryClient();
  const entrada = useRef<HTMLInputElement>(null);
  const [passo, setPasso] = useState<Passo>({ n: 1 });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const simular = async (arquivo: File) => {
    setErro(null);
    if (arquivo.size > TAMANHO_MAX) {
      setErro('O arquivo passa de 2 MB. Divida a planilha em partes menores.');
      return;
    }
    setEnviando(true);
    try {
      const relatorio = (await enviar(arquivo, true)) as RelatorioImportacao;
      setPasso({ n: 2, arquivo, relatorio });
    } catch (e) {
      setErro(textoDoErro(e));
    } finally {
      setEnviando(false);
      if (entrada.current) entrada.current.value = '';
    }
  };

  const importar = async (arquivo: File) => {
    setErro(null);
    setEnviando(true);
    try {
      const resultado = (await enviar(arquivo, false)) as ResultadoImportacao;
      void qc.invalidateQueries({ queryKey: chavesPainel.alunos });
      void qc.invalidateQueries({ queryKey: chavesPainel.turmas });
      void qc.invalidateQueries({ queryKey: chavesPainel.pendencias });
      setPasso({ n: 3, resultado });
    } catch (e) {
      // Algo mudou entre a simulação e a importação (ex.: alguém cadastrou
      // uma das matrículas): a API devolve o relatório novo, que mostramos.
      if (ehErroApi(e, 'IMPORTACAO_COM_ERROS') && e.detalhes) setPasso({ n: 2, arquivo, relatorio: e.detalhes as RelatorioImportacao });
      setErro(textoDoErro(e));
    } finally {
      setEnviando(false);
    }
  };

  const baixarModelo = () => baixarArquivo('/v1/admin/alunos/importar/modelo', 'modelo-alunos-lanchei.csv').catch((e: unknown) => setErro(textoDoErro(e)));

  return (
    <>
      <Link to="/painel/escola/alunos" className={`${cx.link} text-sm no-underline`}>
        ← Alunos
      </Link>
      <h1 className="m-0 hidden text-[30px] font-extrabold tracking-[-0.02em] sm:block">Importar planilha</h1>

      <ol className="m-0 flex list-none flex-wrap gap-2 p-0 text-sm font-bold" aria-label="Passos">
        {['Arquivo', 'Conferir', 'Pronto'].map((nome, i) => (
          <li
            key={nome}
            aria-current={passo.n === i + 1 ? 'step' : undefined}
            className={`rounded-full px-3.5 py-2 ${passo.n === i + 1 ? 'bg-texto text-white' : passo.n > i + 1 ? 'bg-aprovado-suave text-aprovado-texto' : 'bg-neutro text-texto-3'}`}
          >
            {i + 1}. {nome}
          </li>
        ))}
      </ol>

      {erro && <MensagemErro>{erro}</MensagemErro>}

      {passo.n === 1 && (
        <section className={`${cx.cartao} flex max-w-[760px] flex-col gap-4 p-5`}>
          <h2 className="m-0 text-lg font-extrabold">1. Prepare a planilha</h2>
          <ol className="m-0 flex flex-col gap-1.5 pl-5 text-[15px] leading-snug text-texto-2">
            <li>Baixe o modelo e preencha uma linha por aluno: nome, matrícula, turma e até 2 e-mails de responsáveis.</li>
            <li>
              No Excel, salve como <strong>"CSV UTF-8 (delimitado por vírgulas)"</strong>. O Excel em português grava com ";", que é o separador do modelo.
            </li>
            <li>Turmas que ainda não existem no ano letivo atual são criadas sozinhas.</li>
          </ol>
          <div className="flex flex-wrap gap-2.5">
            <button type="button" onClick={() => void baixarModelo()} className={cx.botaoSecundario}>
              Baixar modelo
            </button>
            <button type="button" onClick={() => entrada.current?.click()} disabled={enviando} className={cx.botaoPrimario}>
              {enviando ? 'Conferindo…' : 'Escolher arquivo e conferir'}
            </button>
            <input
              ref={entrada}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              aria-label="Planilha CSV"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void simular(f);
              }}
            />
          </div>
          <p className="m-0 text-[13px] text-texto-3">Conferir não grava nada: você vê o resultado antes de importar.</p>
          {enviando && <Carregando texto="Conferindo a planilha…" />}
        </section>
      )}

      {passo.n === 2 && (
        <section className={`${cx.cartao} flex flex-col gap-4 p-5`}>
          <h2 className="m-0 text-lg font-extrabold">2. Confira: {passo.arquivo.name}</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <Numero rotulo="Linhas na planilha" valor={passo.relatorio.totalLinhas} />
            <Numero rotulo="Alunos válidos" valor={passo.relatorio.validos} />
            <Numero rotulo="Linhas com erro" valor={errosPorLinha(passo.relatorio.erros).length} destaque={passo.relatorio.erros.length > 0} />
          </div>
          {passo.relatorio.turmasNovas.length > 0 && (
            <p className="m-0 text-[15px] text-texto-2">
              <strong>Turmas que serão criadas:</strong> {passo.relatorio.turmasNovas.join(', ')}
            </p>
          )}

          {passo.relatorio.erros.length > 0 ? (
            <>
              <MensagemErro>Corrija as linhas abaixo na planilha e confira de novo. Enquanto houver erro, nada é importado.</MensagemErro>
              <div className="max-h-[420px] overflow-y-auto rounded-xl border border-borda">
                <table className="w-full border-collapse text-[15px]">
                  <thead className="sticky top-0 bg-superficie">
                    <tr className="text-left text-[13px] text-texto-3">
                      <th className="px-4 py-2.5 font-bold">Linha</th>
                      <th className="px-4 py-2.5 font-bold">Problema</th>
                    </tr>
                  </thead>
                  <tbody>
                    {errosPorLinha(passo.relatorio.erros).map((l) => (
                      <tr key={l.linha} className="border-t border-neutro align-top">
                        <td className="px-4 py-2 font-bold">{l.linha}</td>
                        <td className="px-4 py-2">
                          {l.problemas.map((p) => (
                            <div key={p}>{p}</div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : passo.relatorio.validos === 0 ? (
            <MensagemErro>A planilha não tem nenhum aluno. Confira se preencheu abaixo do cabeçalho.</MensagemErro>
          ) : (
            <MensagemOk>
              Tudo certo: {passo.relatorio.validos} {passo.relatorio.validos === 1 ? 'aluno será importado' : 'alunos serão importados'}, e os responsáveis
              recebem o convite por e-mail.
            </MensagemOk>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button type="button" onClick={() => (setPasso({ n: 1 }), setErro(null))} disabled={enviando} className={cx.botaoSecundario}>
              Escolher outro arquivo
            </button>
            {passo.relatorio.erros.length === 0 && passo.relatorio.validos > 0 && (
              <button type="button" onClick={() => void importar(passo.arquivo)} disabled={enviando} className={cx.botaoPrimario}>
                {enviando ? 'Importando…' : `Importar ${passo.relatorio.validos} ${passo.relatorio.validos === 1 ? 'aluno' : 'alunos'}`}
              </button>
            )}
          </div>
        </section>
      )}

      {passo.n === 3 && (
        <section className={`${cx.cartao} flex max-w-[760px] flex-col gap-4 p-5`}>
          <h2 className="m-0 text-lg font-extrabold">3. Pronto!</h2>
          <MensagemOk>
            {passo.resultado.importados} {passo.resultado.importados === 1 ? 'aluno importado' : 'alunos importados'}
            {passo.resultado.turmasCriadas.length > 0 && `, turmas criadas: ${passo.resultado.turmasCriadas.join(', ')}`}.{' '}
            {passo.resultado.convitesCriados} {passo.resultado.convitesCriados === 1 ? 'convite enviado' : 'convites enviados'} aos responsáveis.
          </MensagemOk>
          <p className="m-0 text-[15px] text-texto-2">Próximos passos: fotos dos alunos (na ficha de cada um) e as carteirinhas da turma.</p>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/painel/escola/carteirinhas" className={`${cx.botaoPrimario} no-underline`}>
              Emitir carteirinhas
            </Link>
            <Link to="/painel/escola/alunos" className={`${cx.botaoSecundario} no-underline`}>
              Ver alunos
            </Link>
          </div>
        </section>
      )}
    </>
  );
}

function Numero({ rotulo, valor, destaque = false }: { rotulo: string; valor: number; destaque?: boolean }) {
  return (
    <div className={`flex flex-col gap-1 rounded-[14px] p-3.5 ${destaque ? 'bg-erro-suave text-erro-texto' : 'bg-neutro'}`}>
      <span className="text-[13px] font-semibold">{rotulo}</span>
      <span className="text-[26px] font-extrabold">{valor}</span>
    </div>
  );
}

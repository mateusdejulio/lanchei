// Ficha do aluno na Cantina (etapa6 §4.5): dados básicos e saldo + as abas
// "Histórico" (o mesmo componente da Diretoria) e "Ações da cantina":
//   - ajuste de saldo (crédito/débito, descrição obrigatória, confirmação dupla);
//   - encerrar com reembolso (forma, comprovante, confirmação digitando o nome).
// As duas ações mexem em dinheiro de verdade: por isso as confirmações.
// O e-mail "solicitação de encerramento" da Diretoria abre esta tela já em ?aba=acoes.
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { formatarCentavos, formatarData, type FichaAlunoBase, type FormaReembolso } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { useSessao } from '../../compartilhado/sessao';
import { FotoAluno } from '../../caixa/componentes/FotoAluno';
import { chavesPainel, useFichaCantina, useFuso } from '../consultas';
import { CampoDinheiro } from '../compartilhado/CampoDinheiro';
import { HistoricoAluno } from '../compartilhado/HistoricoAluno';
import { ROTULO_FORMA_REEMBOLSO, ROTULO_STATUS_ALUNO } from '../textos';
import { useDefinirTitulo } from '../layout/titulo';
import { Carregando, cx, MensagemErro, MensagemOk } from '../ui';
import { Modal } from '../../compartilhado/ui/Modal';

const ABAS = [
  { id: 'historico', nome: 'Histórico' },
  { id: 'acoes', nome: 'Ações da cantina' },
] as const;

/** Limite do ajuste na API: ± R$ 5.000,00. */
const AJUSTE_MAX = 500_000;

/**
 * Confirmação "digite o nome do aluno": sem diferença de maiúsculas,
 * acentos ou espaços extras ("joao  silva" confere com "João Silva").
 * O objetivo é a pessoa LER o nome de quem vai encerrar, não acertar a grafia.
 */
export function nomeConfere(digitado: string, nome: string): boolean {
  const normalizar = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  return normalizar(digitado) !== '' && normalizar(digitado) === normalizar(nome);
}

export function FichaAlunoCantina() {
  const id = Number(useParams().id);
  const [params, setParams] = useSearchParams();
  const aba = params.get('aba') === 'acoes' ? 'acoes' : 'historico';
  const ficha = useFichaCantina(id);
  const { usuario } = useSessao();
  useDefinirTitulo('Ficha do aluno');

  if (!Number.isInteger(id) || id <= 0) return <MensagemErro>Aluno não encontrado.</MensagemErro>;

  return (
    <>
      <Link to="/painel/cantina/alunos" className={`${cx.link} text-sm no-underline`}>
        ← Alunos
      </Link>
      {ficha.isLoading && <Carregando />}
      {ficha.isError && <MensagemErro erro={ficha.error} />}
      {ficha.data && (
        <>
          <Cabecalho ficha={ficha.data} />
          <div role="tablist" aria-label="Seções do aluno" className="flex gap-1.5 border-b border-borda">
            {ABAS.map((a) => (
              <button
                key={a.id}
                type="button"
                role="tab"
                aria-selected={a.id === aba}
                onClick={() => setParams({ aba: a.id }, { replace: true })}
                className={`h-11 shrink-0 border-0 bg-transparent px-4 text-[15px] font-bold ${
                  a.id === aba ? 'text-texto shadow-[inset_0_-3px_0_var(--color-marca)]' : 'text-texto-3'
                }`}
              >
                {a.nome}
              </button>
            ))}
          </div>
          <div role="tabpanel" aria-label={ABAS.find((a) => a.id === aba)?.nome} className="flex flex-col gap-4">
            {aba === 'historico' ? (
              <HistoricoAluno
                escola={usuario?.escola?.nome ?? ''}
                aluno={{
                  id,
                  nome: ficha.data.aluno.nome,
                  matricula: ficha.data.aluno.matricula,
                  turma: ficha.data.aluno.turma?.nome ?? null,
                  saldoCentavos: ficha.data.saldoCentavos,
                }}
              />
            ) : (
              <AcoesCantina ficha={ficha.data} />
            )}
          </div>
        </>
      )}
    </>
  );
}

function Cabecalho({ ficha }: { ficha: FichaAlunoBase }) {
  const a = ficha.aluno;
  const fuso = useFuso();
  return (
    <section className={`${cx.cartao} flex flex-wrap items-center gap-5 p-4 sm:p-5`}>
      <FotoAluno alunoId={a.temFoto ? a.id : null} nome={a.nome} tamanho={80} origem="admin" />
      <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1">
        <h1 className="m-0 text-[22px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[26px]">{a.nome}</h1>
        <span className="text-[15px] font-semibold text-texto-2">
          {a.turma?.nome ?? 'Sem turma'} · Matrícula {a.matricula} · {ROTULO_STATUS_ALUNO[a.status]}
          {a.encerradoEm && ` em ${formatarData(a.encerradoEm, fuso)}`}
        </span>
      </div>
      <div className="flex flex-col gap-0.5 sm:items-end">
        <span className="text-[13px] font-bold text-texto-3">Saldo atual</span>
        <span className="text-[26px] font-extrabold">{formatarCentavos(ficha.saldoCentavos)}</span>
      </div>
    </section>
  );
}

function AcoesCantina({ ficha }: { ficha: FichaAlunoBase }) {
  const [ajustando, setAjustando] = useState(false);
  const [encerrando, setEncerrando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const encerrado = ficha.aluno.status === 'ENCERRADO';

  return (
    <>
      {aviso && <MensagemOk>{aviso}</MensagemOk>}
      <section className={`${cx.cartao} flex flex-col gap-2 p-5`}>
        <h2 className="m-0 text-lg font-extrabold">Ajuste de saldo</h2>
        <p className="m-0 text-[15px] leading-snug text-texto-2">
          {encerrado
            ? 'A conta está encerrada: só é possível debitar (por exemplo, um Pix que chegou depois do encerramento e já foi devolvido à família).'
            : 'Crédito ou débito manual, com descrição: Pix contestado, erro de caixa, cortesia. Fica no extrato e na auditoria.'}
        </p>
        <button type="button" onClick={() => setAjustando(true)} className={`${cx.botaoSecundario} self-start`}>
          Fazer ajuste
        </button>
      </section>

      <section className={`${cx.cartao} flex flex-col gap-2 p-5`}>
        <h2 className="m-0 text-lg font-extrabold">Encerrar com reembolso</h2>
        {encerrado ? (
          <p className="m-0 text-[15px] text-texto-2">Este aluno já está encerrado.</p>
        ) : (
          <>
            <p className="m-0 text-[15px] leading-snug text-texto-2">
              Quando o aluno sai da escola. O saldo (<span className="whitespace-nowrap">{formatarCentavos(ficha.saldoCentavos)}</span>) é devolvido à família por fora (Pix, transferência ou dinheiro) e
              registrado aqui; a carteirinha deixa de funcionar e os responsáveis recebem um e-mail.
            </p>
            <button type="button" onClick={() => setEncerrando(true)} className={`${cx.botaoSecundario} self-start text-recusado`}>
              Encerrar conta do aluno
            </button>
          </>
        )}
      </section>

      {ajustando && <ModalAjuste ficha={ficha} aoFechar={() => setAjustando(false)} aoConcluir={setAviso} />}
      {encerrando && <ModalEncerramento ficha={ficha} aoFechar={() => setEncerrando(false)} aoConcluir={setAviso} />}
    </>
  );
}

function atualizarAluno(qc: ReturnType<typeof useQueryClient>, alunoId: number) {
  void qc.invalidateQueries({ queryKey: chavesPainel.ficha(alunoId) });
  void qc.invalidateQueries({ queryKey: chavesPainel.extrato(alunoId) });
  void qc.invalidateQueries({ queryKey: chavesPainel.alunos });
  void qc.invalidateQueries({ queryKey: chavesPainel.resumo });
}

function ModalAjuste({ ficha, aoFechar, aoConcluir }: { ficha: FichaAlunoBase; aoFechar: () => void; aoConcluir: (m: string) => void }) {
  const qc = useQueryClient();
  const encerrado = ficha.aluno.status === 'ENCERRADO';
  const [sentido, setSentido] = useState<'CREDITO' | 'DEBITO'>(encerrado ? 'DEBITO' : 'CREDITO');
  const [valor, setValor] = useState<number | null>(null);
  const [descricao, setDescricao] = useState('');
  // Confirmação dupla: 1º preenche, 2º confere o resumo e confirma.
  const [conferindo, setConferindo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);

  const sinal = sentido === 'CREDITO' ? 1 : -1;
  const saldoDepois = valor === null ? null : ficha.saldoCentavos + sinal * valor;
  const valido = valor !== null && descricao.trim().length >= 5 && (saldoDepois ?? 0) >= 0;
  const nome = ficha.aluno.nome;

  const confirmar = async () => {
    if (!valido || valor === null) return;
    setEnviando(true);
    setErro(null);
    try {
      await api.post(`/v1/admin/alunos/${ficha.aluno.id}/ajustes`, { valorCentavos: sinal * valor, descricao: descricao.trim() });
      atualizarAluno(qc, ficha.aluno.id);
      aoConcluir(`Ajuste lançado: ${sentido === 'CREDITO' ? 'crédito' : 'débito'} de ${formatarCentavos(valor)} para ${nome}.`);
      aoFechar();
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  };

  return (
    <Modal aberto aoFechar={aoFechar} rotulo="Ajuste de saldo" className="w-[500px]">
      {!conferindo ? (
        <form
          className="flex flex-col gap-4 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (valido) setConferindo(true);
          }}
        >
          <h2 className="m-0 text-xl font-extrabold">Ajuste de saldo</h2>
          <p className="m-0 text-[15px] text-texto-2">
            {nome} · saldo atual <strong>{formatarCentavos(ficha.saldoCentavos)}</strong>
          </p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo de ajuste">
            {(['CREDITO', 'DEBITO'] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={sentido === s}
                disabled={s === 'CREDITO' && encerrado}
                onClick={() => setSentido(s)}
                className={`h-11 rounded-xl text-[15px] font-bold disabled:opacity-40 ${sentido === s ? 'bg-texto text-white' : 'border border-borda-2 bg-superficie'}`}
              >
                {s === 'CREDITO' ? '+ Crédito' : '− Débito'}
              </button>
            ))}
          </div>
          <CampoDinheiro rotulo="Valor" aoMudar={setValor} min={1} max={AJUSTE_MAX} autoFocus />
          <label className={cx.rotulo}>
            Descrição (aparece no extrato)
            <input value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={255} placeholder="Ex.: Pix de 10/11 contestado pelo banco" className={cx.campo} />
          </label>
          {saldoDepois !== null && (
            <p className={`m-0 text-[15px] font-semibold ${saldoDepois < 0 ? 'text-recusado' : 'text-texto-2'}`}>
              {saldoDepois < 0 ? 'O saldo não pode ficar negativo.' : `Saldo depois do ajuste: ${formatarCentavos(saldoDepois)}`}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
              Cancelar
            </button>
            <button type="submit" disabled={!valido} className={cx.botaoPrimario}>
              Continuar
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-4 p-6">
          <h2 className="m-0 text-xl font-extrabold">Confirme o ajuste</h2>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[15px]">
            <dt className="font-semibold text-texto-3">Aluno</dt>
            <dd className="m-0 font-bold">{nome}</dd>
            <dt className="font-semibold text-texto-3">{sentido === 'CREDITO' ? 'Crédito' : 'Débito'}</dt>
            <dd className="m-0 font-bold">
              {sentido === 'CREDITO' ? '+' : '−'} {formatarCentavos(valor ?? 0)}
            </dd>
            <dt className="font-semibold text-texto-3">Saldo</dt>
            <dd className="m-0">
              {formatarCentavos(ficha.saldoCentavos)} → <strong>{formatarCentavos(saldoDepois ?? 0)}</strong>
            </dd>
            <dt className="font-semibold text-texto-3">Descrição</dt>
            <dd className="m-0">{descricao.trim()}</dd>
          </dl>
          {erro !== null && <MensagemErro erro={erro} />}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConferindo(false)} disabled={enviando} className={cx.botaoSecundario}>
              Voltar
            </button>
            <button type="button" onClick={() => void confirmar()} disabled={enviando} className={cx.botaoPrimario}>
              {enviando ? 'Lançando…' : 'Confirmar ajuste'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function ModalEncerramento({ ficha, aoFechar, aoConcluir }: { ficha: FichaAlunoBase; aoFechar: () => void; aoConcluir: (m: string) => void }) {
  const qc = useQueryClient();
  const saldo = ficha.saldoCentavos;
  const nome = ficha.aluno.nome;
  const [motivo, setMotivo] = useState('');
  const [forma, setForma] = useState<FormaReembolso | ''>('');
  const [comprovante, setComprovante] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);

  const valido = motivo.trim().length >= 3 && (saldo === 0 || forma !== '') && nomeConfere(confirmacao, nome);

  const encerrar = async () => {
    if (!valido) return;
    setEnviando(true);
    setErro(null);
    try {
      await api.post(`/v1/admin/alunos/${ficha.aluno.id}/encerramento`, {
        motivo: motivo.trim(),
        ...(saldo > 0 && forma ? { reembolso: { forma, ...(comprovante.trim() ? { comprovanteRef: comprovante.trim() } : {}) } } : {}),
      });
      atualizarAluno(qc, ficha.aluno.id);
      aoConcluir(
        saldo > 0
          ? `${nome} foi encerrado. Reembolso de ${formatarCentavos(saldo)} registrado (${ROTULO_FORMA_REEMBOLSO[forma as FormaReembolso].toLowerCase()}).`
          : `${nome} foi encerrado.`,
      );
      aoFechar();
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  };

  return (
    <Modal aberto aoFechar={aoFechar} rotulo="Encerrar conta do aluno" className="w-[540px]">
      <form
        className="flex max-h-[calc(100vh-32px)] flex-col gap-4 overflow-y-auto p-6"
        onSubmit={(e) => {
          e.preventDefault();
          void encerrar();
        }}
      >
        <h2 className="m-0 text-xl font-extrabold">Encerrar a conta de {nome}?</h2>
        <div className="rounded-xl bg-neutro px-4 py-3">
          <span className="block text-[13px] font-bold text-texto-3">Saldo a devolver</span>
          <span className="text-[26px] font-extrabold">{formatarCentavos(saldo)}</span>
        </div>
        <label className={cx.rotulo}>
          Motivo
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={255} placeholder="Ex.: transferido de escola" className={cx.campo} />
        </label>
        {saldo > 0 && (
          <>
            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="mb-1 p-0 text-[13px] font-bold text-texto-2">Como o valor foi devolvido à família?</legend>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(ROTULO_FORMA_REEMBOLSO) as FormaReembolso[]).map((f) => (
                  <label
                    key={f}
                    className={`flex h-11 cursor-pointer items-center justify-center rounded-xl text-[15px] font-bold ${
                      forma === f ? 'bg-texto text-white' : 'border border-borda-2 bg-superficie'
                    }`}
                  >
                    <input type="radio" name="forma" value={f} checked={forma === f} onChange={() => setForma(f)} className="sr-only" />
                    {ROTULO_FORMA_REEMBOLSO[f]}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className={cx.rotulo}>
              Comprovante (opcional)
              <input
                value={comprovante}
                onChange={(e) => setComprovante(e.target.value)}
                maxLength={255}
                placeholder="Ex.: ID da transação Pix ou nº do recibo"
                className={cx.campo}
              />
            </label>
          </>
        )}
        <p className="m-0 text-[15px] leading-snug text-texto-2">
          A carteirinha deixa de funcionar na hora e os convites pendentes são cancelados. Os responsáveis continuam vendo o extrato no app. <strong>Não dá para desfazer.</strong>
        </p>
        <label className={cx.rotulo}>
          Para confirmar, digite o nome do aluno: {nome}
          <input value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} autoComplete="off" className={cx.campo} />
        </label>
        {erro !== null && <MensagemErro erro={erro} />}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={!valido || enviando} className={cx.botaoPerigo}>
            {enviando ? 'Encerrando…' : saldo > 0 ? `Encerrar e registrar reembolso` : 'Encerrar conta'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

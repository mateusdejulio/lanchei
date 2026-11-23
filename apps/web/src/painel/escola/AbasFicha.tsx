// Abas da ficha do aluno na Diretoria (etapa6 §5.3): Responsáveis,
// Carteirinha, Regras dos pais (só leitura) e Dados (editar, inativar,
// solicitar encerramento). O Histórico é o componente compartilhado.
import { useState, type ReactNode } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { DIAS, formatarCentavos, formatarData, type CarteirinhaParaImprimir, type Dia, type FichaAlunoEscola } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { useSessao } from '../../compartilhado/sessao';
import { chavesPainel, useFuso, useTurmas } from '../consultas';
import { ImpressaoCarteirinhas } from '../compartilhado/ImpressaoCarteirinhas';
import { ModalConfirmar } from '../compartilhado/ModalConfirmar';
import { seloCarteirinha } from '../textos';
import { cx, MensagemErro, MensagemOk, Selo } from '../ui';

/** Depois de qualquer ação: recarrega a ficha, a lista e as pendências (o histórico não muda). */
function atualizarAluno(qc: QueryClient, id: number) {
  void qc.invalidateQueries({ queryKey: chavesPainel.ficha(id) });
  void qc.invalidateQueries({ queryKey: chavesPainel.alunos });
  void qc.invalidateQueries({ queryKey: chavesPainel.pendencias });
}

function Bloco({ titulo, children, acao }: { titulo: string; children: ReactNode; acao?: ReactNode }) {
  return (
    <section className={`${cx.cartao} flex flex-col gap-3 p-4 sm:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-lg font-extrabold">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

const encerrado = (f: FichaAlunoEscola) => f.aluno.status === 'ENCERRADO';

// ---------------------------------------------------------------- Responsáveis

export function AbaResponsaveis({ ficha }: { ficha: FichaAlunoEscola }) {
  const qc = useQueryClient();
  const fuso = useFuso();
  const id = ficha.aluno.id;
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState<
    { tipo: 'desvincular'; responsavelId: number; nome: string } | { tipo: 'revogar'; conviteId: number; email: string } | null
  >(null);

  const acao = async (fn: () => Promise<unknown>, mensagem: string) => {
    setErro(null);
    setOk(null);
    await fn();
    atualizarAluno(qc, id);
    setOk(mensagem);
  };

  const convidar = async () => {
    setEnviando(true);
    try {
      await acao(() => api.post(`/v1/admin/alunos/${id}/convites`, { email: email.trim() }), `Convite enviado para ${email.trim()}.`);
      setEmail('');
    } catch (e) {
      setErro(e);
    } finally {
      setEnviando(false);
    }
  };

  const reenviar = async (conviteId: number, para: string) => {
    try {
      await acao(() => api.post(`/v1/admin/convites/${conviteId}/reenviar`), `Novo convite enviado para ${para}. O código anterior deixou de valer.`);
    } catch (e) {
      setErro(e);
    }
  };

  return (
    <>
      {ok && <MensagemOk>{ok}</MensagemOk>}
      {erro !== null && <MensagemErro erro={erro} />}

      <Bloco titulo="Responsáveis vinculados">
        {ficha.responsaveis.length === 0 ? (
          <p className="m-0 text-[15px] text-aviso-texto">Nenhum responsável vinculado. Sem isso, ninguém consegue depositar nem acompanhar as compras.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {ficha.responsaveis.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 border-t border-neutro py-3 first:border-t-0 first:pt-0">
                <div className="flex min-w-0 grow flex-col">
                  <span className="text-[15px] font-bold">{r.nome}</span>
                  <span className="break-all text-sm text-texto-2">{r.email}</span>
                  <span className="text-[13px] font-semibold text-texto-3">Vinculado desde {formatarData(r.vinculadoEm, fuso)}</span>
                </div>
                {!encerrado(ficha) && (
                  <button type="button" onClick={() => setConfirmar({ tipo: 'desvincular', responsavelId: r.id, nome: r.nome })} className={cx.botaoLinha}>
                    Desvincular
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Bloco>

      <Bloco titulo="Convites">
        {ficha.convites.length === 0 ? (
          <p className="m-0 text-[15px] text-texto-3">Nenhum convite pendente.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {ficha.convites.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 border-t border-neutro py-3 first:border-t-0 first:pt-0">
                <div className="flex min-w-0 grow flex-col gap-1">
                  <span className="break-all text-[15px] font-bold">{c.email}</span>
                  <span className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-texto-3">
                    {c.status === 'VENCIDO' ? <Selo tom="aviso">Vencido</Selo> : <Selo tom="info">Pendente</Selo>}
                    {c.status === 'VENCIDO' ? `venceu em ${formatarData(c.expiraEm, fuso)}` : `vale até ${formatarData(c.expiraEm, fuso)}`}
                    {c.enviadoEm === null && <Selo tom="erro">E-mail não enviado</Selo>}
                  </span>
                </div>
                {!encerrado(ficha) && (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => void reenviar(c.id, c.email)} className={cx.botaoLinha}>
                      Reenviar
                    </button>
                    <button type="button" onClick={() => setConfirmar({ tipo: 'revogar', conviteId: c.id, email: c.email })} className={cx.botaoLinha}>
                      Revogar
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Bloco>

      {!encerrado(ficha) && (
        <Bloco titulo="Convidar responsável">
          <form
            className="flex flex-wrap items-end gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (email.includes('@')) void convidar();
            }}
          >
            <label className={`${cx.rotulo} flex-[1_1_260px]`}>
              E-mail do responsável
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={cx.campo} />
            </label>
            <button type="submit" disabled={!email.includes('@') || enviando} className={`${cx.botaoPrimario} grow sm:grow-0`}>
              {enviando ? 'Enviando…' : 'Enviar convite'}
            </button>
          </form>
          <p className="m-0 text-[13px] text-texto-3">O responsável recebe um e-mail com o código para vincular o aluno no app. O convite vale 7 dias.</p>
        </Bloco>
      )}

      {confirmar?.tipo === 'desvincular' && (
        <ModalConfirmar
          titulo={`Desvincular ${confirmar.nome}?`}
          rotuloBotao="Desvincular"
          perigo
          pedirMotivo={{ rotulo: 'Motivo (vai para a auditoria)', exemplo: 'Ex.: pedido da família, guarda alterada' }}
          aoConfirmar={(motivo) =>
            acao(() => api.post(`/v1/admin/alunos/${id}/responsaveis/${confirmar.responsavelId}/desvincular`, { motivo }), `${confirmar.nome} foi desvinculado.`)
          }
          aoFechar={() => setConfirmar(null)}
        >
          <p className="m-0">Esta pessoa deixa de ver o saldo e o extrato e não consegue mais depositar. Ela recebe um e-mail avisando.</p>
        </ModalConfirmar>
      )}
      {confirmar?.tipo === 'revogar' && (
        <ModalConfirmar
          titulo="Revogar convite?"
          rotuloBotao="Revogar"
          perigo
          aoConfirmar={() => acao(() => api.post(`/v1/admin/convites/${confirmar.conviteId}/revogar`), 'Convite revogado.')}
          aoFechar={() => setConfirmar(null)}
        >
          <p className="m-0">O código enviado para {confirmar.email} deixa de funcionar.</p>
        </ModalConfirmar>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Carteirinha

export function AbaCarteirinha({ ficha }: { ficha: FichaAlunoEscola }) {
  const qc = useQueryClient();
  const fuso = useFuso();
  const { usuario } = useSessao();
  const id = ficha.aluno.id;
  const cart = ficha.carteirinha;
  const selo = seloCarteirinha(cart?.status ?? null);
  const [confirmar, setConfirmar] = useState<'emitir' | 'desbloquear' | null>(null);
  const [impressao, setImpressao] = useState<CarteirinhaParaImprimir[] | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const emitir = async (motivo: string) => {
    const r = await api.post<{ qrConteudo: string; aluno: { id: number; nome: string; turma: string | null } }>(
      `/v1/admin/alunos/${id}/carteirinhas`,
      motivo ? { motivo } : {},
    );
    atualizarAluno(qc, id);
    // Vai DIRETO para a impressão: o QR só existe nesta resposta.
    setImpressao([{ alunoId: r.aluno.id, nome: r.aluno.nome, turma: r.aluno.turma, temFoto: ficha.aluno.temFoto, qrConteudo: r.qrConteudo }]);
  };

  return (
    <>
      {ok && <MensagemOk>{ok}</MensagemOk>}
      <Bloco titulo="Carteirinha">
        <div className="flex flex-wrap items-center gap-3">
          <Selo tom={selo.tom}>{selo.texto}</Selo>
          {cart && <span className="text-sm font-semibold text-texto-3">Emitida em {formatarData(cart.emitidaEm, fuso)}</span>}
        </div>
        <p className="m-0 text-[15px] text-texto-2">
          {cart === null
            ? 'Este aluno ainda não tem carteirinha. Emita e imprima para ele poder comprar com o QR Code.'
            : cart.status === 'BLOQUEADA'
              ? 'Os responsáveis bloquearam a carteirinha pelo app (ex.: perda). Desbloqueie se ela foi encontrada, ou emita uma nova.'
              : 'Perdeu ou estragou? Emita uma nova: a atual para de funcionar na hora.'}
        </p>
        {!encerrado(ficha) && (
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => (cart ? setConfirmar('emitir') : void emitir(''))}
              className={`${cx.botaoPrimario} grow sm:grow-0`}
            >
              {cart ? 'Emitir nova carteirinha' : 'Emitir carteirinha'}
            </button>
            {cart?.status === 'BLOQUEADA' && (
              <button type="button" onClick={() => setConfirmar('desbloquear')} className={`${cx.botaoSecundario} grow sm:grow-0`}>
                Desbloquear
              </button>
            )}
          </div>
        )}
      </Bloco>

      {confirmar === 'emitir' && (
        <ModalConfirmar
          titulo="Emitir nova carteirinha?"
          rotuloBotao="Emitir e imprimir"
          perigo
          pedirMotivo={{ rotulo: 'Motivo', exemplo: 'Ex.: perdeu, estragou' }}
          aoConfirmar={emitir}
          aoFechar={() => setConfirmar(null)}
        >
          <p className="m-0">
            A carteirinha atual <strong>para de funcionar agora</strong>. Os responsáveis são avisados no app. Em seguida abre a impressão.
          </p>
        </ModalConfirmar>
      )}
      {confirmar === 'desbloquear' && (
        <ModalConfirmar
          titulo="Desbloquear a carteirinha?"
          rotuloBotao="Desbloquear"
          aoConfirmar={async () => {
            await api.post(`/v1/admin/alunos/${id}/carteirinha/desbloquear`);
            atualizarAluno(qc, id);
            setOk('Carteirinha desbloqueada. Os responsáveis foram avisados no app.');
          }}
          aoFechar={() => setConfirmar(null)}
        >
          <p className="m-0">Ela volta a funcionar no caixa. Os responsáveis são avisados no app.</p>
        </ModalConfirmar>
      )}
      {impressao && <ImpressaoCarteirinhas itens={impressao} escola={usuario?.escola?.nome ?? ''} aoFechar={() => setImpressao(null)} />}
    </>
  );
}

// ---------------------------------------------------------------- Regras (só leitura)

const NOME_DIA: Record<Dia, string> = { SEG: 'Seg', TER: 'Ter', QUA: 'Qua', QUI: 'Qui', SEX: 'Sex', SAB: 'Sáb', DOM: 'Dom' };
const limite = (c: number | null) => (c === null ? 'Sem limite' : formatarCentavos(c));

export function AbaRegras({ ficha }: { ficha: FichaAlunoEscola }) {
  const r = ficha.regras;
  const linhas: [string, ReactNode][] = [
    ['Limite por dia', limite(r.limiteDiarioCentavos)],
    ['Limite por semana', limite(r.limiteSemanalCentavos)],
    ['Limite por mês', limite(r.limiteMensalCentavos)],
    [
      'Dias liberados',
      <span key="dias" className="flex flex-wrap gap-1.5">
        {DIAS.map((d) => (
          <Selo key={d} tom={r.diasPermitidos.includes(d) ? 'ok' : 'neutro'}>
            {r.diasPermitidos.includes(d) ? NOME_DIA[d] : <s>{NOME_DIA[d]}</s>}
          </Selo>
        ))}
      </span>,
    ],
    ['Compra sem carteirinha (com PIN)', r.permiteSemCarteirinha ? (r.temPin ? 'Permitida' : 'Permitida, mas o PIN ainda não foi criado') : 'Não permitida'],
    ['Aviso de saldo baixo', r.alertaSaldoBaixoCentavos === null ? 'Desligado' : `Abaixo de ${formatarCentavos(r.alertaSaldoBaixoCentavos)}`],
    [
      'Bloqueados',
      ficha.bloqueios.categorias.length + ficha.bloqueios.produtos.length === 0
        ? 'Nada bloqueado'
        : [...ficha.bloqueios.categorias.map((c) => `${c.nome} (categoria)`), ...ficha.bloqueios.produtos.map((p) => p.nome)].join(', '),
    ],
  ];
  return (
    <Bloco titulo="Regras definidas pelos responsáveis">
      <p className="m-0 text-[15px] text-texto-2">Só para consulta, para atender dúvidas. Quem altera são os responsáveis, pelo app.</p>
      <dl className="m-0 grid gap-x-6 gap-y-3 sm:grid-cols-[minmax(200px,auto)_1fr]">
        {linhas.map(([rotulo, valor]) => (
          <div key={rotulo} className="contents">
            <dt className="text-sm font-bold text-texto-3">{rotulo}</dt>
            <dd className="m-0 text-[15px] font-semibold max-sm:mb-1">{valor}</dd>
          </div>
        ))}
      </dl>
    </Bloco>
  );
}

// ---------------------------------------------------------------- Dados e ações

export function AbaDados({ ficha }: { ficha: FichaAlunoEscola }) {
  const qc = useQueryClient();
  const turmas = useTurmas();
  const a = ficha.aluno;
  const [nome, setNome] = useState(a.nome);
  const [matricula, setMatricula] = useState(a.matricula);
  const [turmaId, setTurmaId] = useState(a.turma ? String(a.turma.id) : '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState<'status' | 'encerrar' | null>(null);

  if (encerrado(ficha)) {
    return (
      <Bloco titulo="Aluno encerrado">
        <p className="m-0 text-[15px] text-texto-2">
          A conta foi encerrada pela cantina{a.encerradoEm ? ` em ${formatarData(a.encerradoEm)}` : ''}. Os dados ficam só para consulta.
        </p>
      </Bloco>
    );
  }

  const mudou = nome.trim() !== a.nome || matricula.trim() !== a.matricula || turmaId !== (a.turma ? String(a.turma.id) : '');
  const salvar = async () => {
    setSalvando(true);
    setErro(null);
    setOk(null);
    try {
      await api.patch(`/v1/admin/alunos/${a.id}`, { nome: nome.trim(), matricula: matricula.trim(), ...(turmaId ? { turmaId: Number(turmaId) } : {}) });
      atualizarAluno(qc, a.id);
      setOk('Dados salvos.');
    } catch (e) {
      setErro(e);
    } finally {
      setSalvando(false);
    }
  };
  const ativo = a.status === 'ATIVO';

  return (
    <>
      {ok && <MensagemOk>{ok}</MensagemOk>}
      <Bloco titulo="Dados do aluno">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (mudou) void salvar();
          }}
        >
          <label className={cx.rotulo}>
            Nome completo
            <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={150} className={cx.campo} />
          </label>
          <div className="flex flex-wrap gap-3">
            <label className={`${cx.rotulo} flex-[1_1_160px]`}>
              Matrícula
              <input value={matricula} onChange={(e) => setMatricula(e.target.value)} maxLength={40} className={cx.campo} />
            </label>
            <label className={`${cx.rotulo} flex-[1_1_160px]`}>
              Turma
              <select value={turmaId} onChange={(e) => setTurmaId(e.target.value)} className={cx.campo}>
                {!a.turma && <option value="">Sem turma</option>}
                {turmas.data?.itens
                  .filter((t) => t.ativo || String(t.id) === turmaId)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          {erro !== null && <MensagemErro erro={erro} />}
          <div>
            <button type="submit" disabled={!mudou || salvando || nome.trim().length < 2 || !matricula.trim()} className={cx.botaoPrimario}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </form>
      </Bloco>

      <Bloco titulo="Situação">
        <p className="m-0 text-[15px] text-texto-2">
          {ativo
            ? 'Aluno ativo: compra normalmente no caixa. Inative se ele saiu da escola temporariamente (o saldo continua guardado).'
            : 'Aluno inativo: não consegue comprar no caixa. O saldo continua guardado.'}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={() => setConfirmar('status')} className={`${cx.botaoSecundario} grow sm:grow-0`}>
            {ativo ? 'Inativar aluno' : 'Reativar aluno'}
          </button>
          <button type="button" onClick={() => setConfirmar('encerrar')} className={`${cx.botaoSecundario} grow sm:grow-0`}>
            Solicitar encerramento à cantina
          </button>
        </div>
        <p className="m-0 text-[13px] text-texto-3">
          O encerramento definitivo (com devolução do saldo aos responsáveis) é feito pela cantina, que recebe o pedido por e-mail.
        </p>
      </Bloco>

      {confirmar === 'status' && (
        <ModalConfirmar
          titulo={ativo ? 'Inativar o aluno?' : 'Reativar o aluno?'}
          rotuloBotao={ativo ? 'Inativar' : 'Reativar'}
          perigo={ativo}
          aoConfirmar={async () => {
            await api.patch(`/v1/admin/alunos/${a.id}`, { status: ativo ? 'INATIVO' : 'ATIVO' });
            atualizarAluno(qc, a.id);
            setOk(ativo ? 'Aluno inativado.' : 'Aluno reativado.');
          }}
          aoFechar={() => setConfirmar(null)}
        >
          <p className="m-0">{ativo ? 'Ele deixa de conseguir comprar no caixa até ser reativado.' : 'Ele volta a comprar normalmente no caixa.'}</p>
        </ModalConfirmar>
      )}
      {confirmar === 'encerrar' && (
        <ModalConfirmar
          titulo="Solicitar encerramento"
          rotuloBotao="Enviar pedido à cantina"
          pedirMotivo={{ rotulo: 'Motivo', exemplo: 'Ex.: transferência para outra escola' }}
          aoConfirmar={async (motivo) => {
            const r = await api.post<{ adminsAvisados: number }>(`/v1/admin/alunos/${a.id}/solicitar-encerramento`, { motivo });
            setOk(
              r.adminsAvisados > 0
                ? `Pedido enviado para ${r.adminsAvisados === 1 ? 'o administrador' : `${r.adminsAvisados} administradores`} da cantina.`
                : 'Pedido registrado, mas a cantina ainda não tem administrador cadastrado para receber o e-mail.',
            );
          }}
          aoFechar={() => setConfirmar(null)}
        >
          <p className="m-0">A cantina recebe um e-mail e faz o encerramento, devolvendo o saldo de {formatarCentavos(ficha.saldoCentavos)} aos responsáveis.</p>
        </ModalConfirmar>
      )}
    </>
  );
}

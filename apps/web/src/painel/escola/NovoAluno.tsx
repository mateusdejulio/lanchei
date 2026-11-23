// "Novo aluno" (etapa6 §5.2): nome, matrícula, turma e até 2 e-mails de
// responsáveis. Os convites saem por e-mail; depois de salvar, abre a ficha.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import type { FichaAlunoEscola } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { Modal } from '../../compartilhado/ui/Modal';
import { useTurmas } from '../consultas';
import { cx, MensagemErro } from '../ui';

export function ModalNovoAluno({ aoFechar }: { aoFechar: () => void }) {
  const qc = useQueryClient();
  const navegar = useNavigate();
  const turmas = useTurmas();
  const ativas = turmas.data?.itens.filter((t) => t.ativo) ?? [];
  const [nome, setNome] = useState('');
  const [matricula, setMatricula] = useState('');
  const [turmaId, setTurmaId] = useState('');
  const [email1, setEmail1] = useState('');
  const [email2, setEmail2] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);

  const valido = nome.trim().length >= 2 && matricula.trim() !== '' && turmaId !== '';

  const salvar = async () => {
    setEnviando(true);
    setErro(null);
    try {
      const emails = [email1, email2].map((e) => e.trim()).filter(Boolean);
      const r = await api.post<FichaAlunoEscola>('/v1/admin/alunos', {
        nome: nome.trim(),
        matricula: matricula.trim(),
        turmaId: Number(turmaId),
        emailsResponsaveis: emails,
      });
      void qc.invalidateQueries({ queryKey: ['admin'] });
      navegar(`/painel/escola/alunos/${r.aluno.id}`);
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  };

  return (
    <Modal aberto aoFechar={aoFechar} rotulo="Novo aluno" className="w-[520px]">
      <form
        className="flex max-h-[calc(100vh-32px)] flex-col gap-4 overflow-y-auto p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (valido) void salvar();
        }}
      >
        <h2 className="m-0 text-xl font-extrabold">Novo aluno</h2>
        {turmas.data && ativas.length === 0 ? (
          <p className="m-0 text-[15px] text-texto-2">
            Antes de cadastrar alunos, crie as turmas em{' '}
            <Link to="/painel/escola/turmas" className={cx.link}>
              Turmas
            </Link>
            .
          </p>
        ) : (
          <>
            <label className={cx.rotulo}>
              Nome completo
              <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} maxLength={150} autoComplete="off" className={cx.campo} />
            </label>
            <div className="flex flex-wrap gap-3">
              <label className={`${cx.rotulo} flex-[1_1_160px]`}>
                Matrícula
                <input value={matricula} onChange={(e) => setMatricula(e.target.value)} maxLength={40} autoComplete="off" className={cx.campo} />
              </label>
              <label className={`${cx.rotulo} flex-[1_1_160px]`}>
                Turma
                <select value={turmaId} onChange={(e) => setTurmaId(e.target.value)} className={cx.campo}>
                  <option value="">Escolha…</option>
                  {ativas.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
              <legend className="mb-1 p-0 text-[15px] font-extrabold">Responsáveis (opcional)</legend>
              <p className="m-0 text-[13px] text-texto-3">Cada e-mail recebe um convite com o código para vincular o aluno no app. Até 2.</p>
              <input type="email" value={email1} onChange={(e) => setEmail1(e.target.value)} aria-label="E-mail do 1º responsável" placeholder="E-mail do 1º responsável" className={cx.campo} />
              <input type="email" value={email2} onChange={(e) => setEmail2(e.target.value)} aria-label="E-mail do 2º responsável" placeholder="E-mail do 2º responsável" className={cx.campo} />
            </fieldset>
          </>
        )}
        {erro !== null && <MensagemErro erro={erro} />}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={!valido || enviando} className={cx.botaoPrimario}>
            {enviando ? 'Salvando…' : 'Cadastrar aluno'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

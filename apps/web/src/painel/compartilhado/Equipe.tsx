// Equipe do painel (etapa6 §4.7 e §5.6). Cada perfil cuida da PRÓPRIA equipe:
//   Cantina   → administradores e operadores de caixa;
//   Diretoria → só usuários da diretoria (papel ESCOLA).
// A API confere isso de novo (PAPEIS_GERENCIAVEIS); a tela só não oferece o que não pode.
// "Convidar" cria o usuário e manda um e-mail para a pessoa definir a senha
// (o link vale 72 h). Ninguém é excluído: desativa-se (o histórico de vendas
// aponta para quem vendeu). Desativar ou mudar o papel derruba as sessões
// abertas da pessoa. A API não deixa ninguém desativar a si mesmo.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { formatarDataHoraCurta, type MembroEquipe, type PapelEquipe } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { useSessao } from '../../compartilhado/sessao';
import { Modal } from '../../compartilhado/ui/Modal';
import { chavesCantina, useEquipe, useFuso } from '../consultas';
import { ROTULO_PAPEL } from '../textos';
import { CabecalhoPagina, Carregando, cx, MensagemErro, MensagemOk, Selo } from '../ui';

export interface OpcaoPapel {
  valor: PapelEquipe;
  descricao: string;
}

/** Cantina: o primeiro da lista é o padrão do convite. */
export const PAPEIS_CANTINA: OpcaoPapel[] = [
  { valor: 'OPERADOR', descricao: 'Usa o caixa e o estoque do caixa.' },
  { valor: 'ADMIN', descricao: 'Tudo do operador + este painel (vendas, produtos, relatórios, equipe).' },
];
export const PAPEIS_DIRETORIA: OpcaoPapel[] = [{ valor: 'ESCOLA', descricao: 'Alunos, turmas, carteirinhas e responsáveis.' }];

export function EquipePainel({ papeis }: { papeis: OpcaoPapel[] }) {
  const fuso = useFuso();
  const equipe = useEquipe();
  const { usuario } = useSessao();
  const [editando, setEditando] = useState<MembroEquipe | 'novo' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const lista = equipe.data?.itens ?? [];

  return (
    <>
      <CabecalhoPagina
        titulo="Equipe"
        direita={
          <button type="button" onClick={() => setEditando('novo')} className={`${cx.botaoPrimario} grow sm:grow-0`}>
            Convidar pessoa
          </button>
        }
      />
      {aviso && <MensagemOk>{aviso}</MensagemOk>}
      {equipe.isError && <MensagemErro erro={equipe.error} />}
      {equipe.isLoading && <Carregando />}

      {lista.length > 0 && (
        <ul className={`${cx.cartao} m-0 flex list-none flex-col p-0`}>
          {lista.map((u, i) => (
            <li key={u.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${i > 0 ? 'border-t border-neutro' : ''} ${u.ativo ? '' : 'text-texto-3'}`}>
              <span className="flex min-w-0 flex-[1_1_220px] flex-col">
                <span className="text-[15px] font-bold">
                  {u.nome}
                  {u.id === usuario?.id && <span className="font-semibold text-texto-3"> (você)</span>}
                </span>
                <span className="truncate text-[13px] font-semibold text-texto-3">
                  {u.email} · {u.ultimoLoginEm ? `último acesso ${formatarDataHoraCurta(u.ultimoLoginEm, fuso)}` : 'ainda não entrou'}
                </span>
              </span>
              <Selo tom={u.papel === 'ADMIN' ? 'info' : 'neutro'}>{ROTULO_PAPEL[u.papel]}</Selo>
              {!u.ativo && <Selo tom="erro">Desativado</Selo>}
              <button type="button" onClick={() => setEditando(u)} className={cx.botaoLinha}>
                Editar
              </button>
            </li>
          ))}
        </ul>
      )}

      {editando && (
        <ModalMembro papeis={papeis} membro={editando === 'novo' ? null : editando} ehVoce={editando !== 'novo' && editando.id === usuario?.id} aoFechar={() => setEditando(null)} aoConcluir={setAviso} />
      )}
    </>
  );
}

function ModalMembro({
  papeis,
  membro,
  ehVoce,
  aoFechar,
  aoConcluir,
}: {
  papeis: OpcaoPapel[];
  membro: MembroEquipe | null; ehVoce: boolean; aoFechar: () => void; aoConcluir: (m: string) => void }) {
  const qc = useQueryClient();
  const novo = membro === null;
  const [nome, setNome] = useState(membro?.nome ?? '');
  const [email, setEmail] = useState('');
  const [papel, setPapel] = useState<PapelEquipe>(membro?.papel ?? papeis[0]!.valor);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const valido = nome.trim().length >= 2 && (!novo || emailOk);

  const enviar = async (corpo: Record<string, unknown>, mensagem: string) => {
    setEnviando(true);
    setErro(null);
    try {
      if (novo) await api.post('/v1/admin/usuarios', corpo);
      else await api.patch(`/v1/admin/usuarios/${membro.id}`, corpo);
      void qc.invalidateQueries({ queryKey: chavesCantina.equipe });
      aoConcluir(mensagem);
      aoFechar();
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  };

  return (
    <Modal aberto aoFechar={aoFechar} rotulo={novo ? 'Convidar pessoa' : `Editar ${membro.nome}`} className="w-[500px]">
      <form
        className="flex max-h-[calc(100vh-32px)] flex-col gap-4 overflow-y-auto p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valido) return;
          if (novo) void enviar({ nome: nome.trim(), email: email.trim(), papel }, `Convite enviado para ${email.trim()}. O link para criar a senha vale 72 horas.`);
          else void enviar({ nome: nome.trim(), ...(ehVoce ? {} : { papel }) }, 'Alterações salvas.');
        }}
      >
        <h2 className="m-0 text-xl font-extrabold">{novo ? 'Convidar para a equipe' : 'Editar pessoa da equipe'}</h2>
        <label className={cx.rotulo}>
          Nome
          <input autoFocus={novo} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={120} className={cx.campo} />
        </label>
        {novo ? (
          <label className={cx.rotulo}>
            E-mail
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={190} placeholder="nome@exemplo.com" className={cx.campo} />
          </label>
        ) : (
          <p className="m-0 text-[15px] text-texto-2">{membro.email}</p>
        )}
        {/* Um papel só (Diretoria): não há o que escolher. */}
        {papeis.length > 1 && (
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" disabled={ehVoce}>
          <legend className="mb-1 p-0 text-[13px] font-bold text-texto-2">Papel{ehVoce && ' (você não pode mudar o seu)'}</legend>
          {papeis.map((p) => (
            <label key={p.valor} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 ${papel === p.valor ? 'border-texto' : 'border-borda-2'}`}>
              <input type="radio" name="papel" checked={papel === p.valor} onChange={() => setPapel(p.valor)} className="mt-1 size-4 accent-texto" />
              <span className="flex flex-col">
                <span className="text-[15px] font-bold">{ROTULO_PAPEL[p.valor]}</span>
                <span className="text-[13px] font-semibold text-texto-3">{p.descricao}</span>
              </span>
            </label>
          ))}
        </fieldset>
        )}
        {erro !== null && <MensagemErro erro={erro} />}
        <div className="flex flex-wrap justify-between gap-2">
          {!novo && !ehVoce ? (
            <button
              type="button"
              disabled={enviando}
              onClick={() =>
                void enviar(
                  { ativo: !membro.ativo },
                  membro.ativo ? `${membro.nome} foi desativado e não consegue mais entrar.` : `${membro.nome} foi reativado.`,
                )
              }
              className={membro.ativo ? `${cx.botaoSecundario} text-recusado` : cx.botaoSecundario}
            >
              {membro.ativo ? 'Desativar' : 'Reativar'}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
              Cancelar
            </button>
            <button type="submit" disabled={!valido || enviando} className={cx.botaoPrimario}>
              {enviando ? 'Enviando…' : novo ? 'Enviar convite' : 'Salvar'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

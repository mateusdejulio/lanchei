// Plataforma (SUPERADMIN, etapa6 §6): as escolas clientes do Lanchei.
// Criar escola (nome, identificador, fuso), convidar o PRIMEIRO usuário da
// Cantina (ADMIN) e da Diretoria (ESCOLA), renomear, ativar e desativar.
//
// Menor privilégio: o superadmin não vê alunos, saldos nem extratos. Depois
// do primeiro convite, cada perfil cadastra a própria equipe no seu painel.
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FUSO_PADRAO, type EscolaPlataforma } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { Modal } from '../../compartilhado/ui/Modal';
import { ModalConfirmar } from '../compartilhado/ModalConfirmar';
import { FUSOS_BRASIL } from '../fusos';
import { CabecalhoPagina, Carregando, cx, MensagemErro, MensagemOk, Selo } from '../ui';

const chave = ['plataforma', 'escolas'] as const;

/**
 * Nome → identificador (slug): minúsculas, sem acento, palavras separadas
 * por hífen, como a API exige ("Colégio São José" → "colegio-sao-jose").
 */
export function slugDoNome(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

export const slugValido = (s: string) => s.length >= 2 && s.length <= 60 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);

type PapelConvite = 'ADMIN' | 'ESCOLA';
const PERFIL: Record<PapelConvite, string> = { ADMIN: 'Cantina', ESCOLA: 'Diretoria' };

export function EscolasPlataforma() {
  const qc = useQueryClient();
  const escolas = useQuery({ queryKey: chave, queryFn: () => api.get<{ itens: EscolaPlataforma[] }>('/v1/plataforma/escolas') });
  const [nova, setNova] = useState(false);
  const [convite, setConvite] = useState<{ escola: EscolaPlataforma; papel: PapelConvite } | null>(null);
  const [renomear, setRenomear] = useState<EscolaPlataforma | null>(null);
  const [alternar, setAlternar] = useState<EscolaPlataforma | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const lista = escolas.data?.itens ?? [];
  const atualizar = () => void qc.invalidateQueries({ queryKey: chave });

  return (
    <>
      <CabecalhoPagina
        titulo="Escolas"
        direita={
          <button type="button" onClick={() => setNova(true)} className={`${cx.botaoPrimario} grow sm:grow-0`}>
            Nova escola
          </button>
        }
      />
      {aviso && <MensagemOk>{aviso}</MensagemOk>}
      {escolas.isLoading && <Carregando />}
      {escolas.isError && <MensagemErro erro={escolas.error} />}
      {escolas.data && lista.length === 0 && <p className="m-0 text-[15px] text-texto-2">Nenhuma escola ainda. Comece em "Nova escola".</p>}

      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {lista.map((e) => (
          <li key={e.id} className={`${cx.cartao} flex flex-col gap-3 p-4 sm:p-5 ${e.ativo ? '' : 'text-texto-3'}`}>
            <div className="flex flex-wrap items-start gap-3">
              <div className="flex min-w-0 flex-[1_1_240px] flex-col">
                <span className="text-lg font-extrabold">{e.nome}</span>
                <span className="text-[13px] font-semibold text-texto-3">
                  {e.slug} · {e.timezone}
                </span>
              </div>
              <Selo tom={e.ativo ? 'ok' : 'neutro'}>{e.ativo ? 'Ativa' : 'Desativada'}</Selo>
            </div>
            <div className="flex flex-wrap gap-2">
              {(['ADMIN', 'ESCOLA'] as const).map((p) => {
                const qtd = p === 'ADMIN' ? e.equipe.admin : e.equipe.escola;
                return (
                  <span key={p} className="flex items-center gap-2">
                    <Selo tom={qtd > 0 ? 'neutro' : 'aviso'}>
                      {PERFIL[p]}: {qtd > 0 ? `${qtd} ${qtd === 1 ? 'usuário' : 'usuários'}` : 'ninguém ainda'}
                    </Selo>
                    {e.ativo && (
                      <button type="button" onClick={() => setConvite({ escola: e, papel: p })} className={cx.botaoLinha}>
                        Convidar {PERFIL[p].toLowerCase()}
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setRenomear(e)} className={cx.botaoLinha}>
                Renomear
              </button>
              <button type="button" onClick={() => setAlternar(e)} className={cx.botaoLinha}>
                {e.ativo ? 'Desativar' : 'Reativar'}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {nova && (
        <ModalNovaEscola
          aoFechar={() => setNova(false)}
          aoCriar={(e) => {
            atualizar();
            setAviso(`Escola ${e.nome} criada. Agora convide o primeiro usuário da Cantina e o da Diretoria.`);
          }}
        />
      )}
      {convite && (
        <ModalConvite
          {...convite}
          aoFechar={() => setConvite(null)}
          aoConvidar={(email) => {
            atualizar();
            setAviso(`Convite enviado para ${email} (${PERFIL[convite.papel]} de ${convite.escola.nome}). O link para criar a senha vale 72 horas.`);
          }}
        />
      )}
      {renomear && (
        <ModalRenomear
          escola={renomear}
          aoFechar={() => setRenomear(null)}
          aoSalvar={() => {
            atualizar();
            setAviso('Nome atualizado.');
          }}
        />
      )}
      {alternar && (
        <ModalConfirmar
          titulo={alternar.ativo ? `Desativar ${alternar.nome}?` : `Reativar ${alternar.nome}?`}
          rotuloBotao={alternar.ativo ? 'Desativar escola' : 'Reativar escola'}
          perigo={alternar.ativo}
          aoFechar={() => setAlternar(null)}
          aoConfirmar={async () => {
            await api.patch(`/v1/plataforma/escolas/${alternar.id}`, { ativo: !alternar.ativo });
            atualizar();
            setAviso(alternar.ativo ? `${alternar.nome} foi desativada.` : `${alternar.nome} foi reativada.`);
          }}
        >
          {alternar.ativo ? (
            <p className="m-0">A equipe da escola (caixa e painel) não consegue mais entrar, e quem está com o sistema aberto sai em até 15 minutos. Os dados ficam guardados e voltam ao reativar.</p>
          ) : (
            <p className="m-0">A equipe da escola volta a poder entrar.</p>
          )}
        </ModalConfirmar>
      )}
    </>
  );
}

function ModalNovaEscola({ aoFechar, aoCriar }: { aoFechar: () => void; aoCriar: (e: EscolaPlataforma) => void }) {
  const [nome, setNome] = useState('');
  // O identificador acompanha o nome até a pessoa mexer nele.
  const [slugManual, setSlugManual] = useState<string | null>(null);
  const [fuso, setFuso] = useState(FUSO_PADRAO);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const slug = slugManual ?? slugDoNome(nome);
  const valido = nome.trim().length >= 2 && slugValido(slug);

  const criar = async () => {
    setEnviando(true);
    setErro(null);
    try {
      const r = await api.post<{ escola: EscolaPlataforma }>('/v1/plataforma/escolas', { nome: nome.trim(), slug, timezone: fuso });
      aoCriar(r.escola);
      aoFechar();
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  };

  return (
    <Modal aberto aoFechar={aoFechar} rotulo="Nova escola" className="w-[520px]">
      <form
        className="flex max-h-[calc(100vh-32px)] flex-col gap-4 overflow-y-auto p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (valido) void criar();
        }}
      >
        <h2 className="m-0 text-xl font-extrabold">Nova escola</h2>
        <label className={cx.rotulo}>
          Nome
          <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} maxLength={150} placeholder="Ex.: Colégio São José" className={cx.campo} />
        </label>
        <label className={cx.rotulo}>
          Identificador (letras minúsculas, números e hífen)
          <input value={slug} onChange={(e) => setSlugManual(e.target.value.toLowerCase())} maxLength={60} className={cx.campo} />
          {slug !== '' && !slugValido(slug) && <span className="text-[13px] font-semibold text-recusado">Use só letras minúsculas, números e hífen (ex.: colegio-sao-jose).</span>}
        </label>
        <label className={cx.rotulo}>
          Fuso horário
          <select value={fuso} onChange={(e) => setFuso(e.target.value)} className={cx.campo}>
            {FUSOS_BRASIL.map((f) => (
              <option key={f.valor} value={f.valor}>
                {f.rotulo}
              </option>
            ))}
          </select>
        </label>
        <p className="m-0 text-[13px] text-texto-3">Depósitos começam em R$ 25 a R$ 500 (a cantina muda depois, nas Configurações).</p>
        {erro !== null && <MensagemErro erro={erro} />}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={!valido || enviando} className={cx.botaoPrimario}>
            {enviando ? 'Criando…' : 'Criar escola'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ModalConvite({ escola, papel, aoFechar, aoConvidar }: { escola: EscolaPlataforma; papel: PapelConvite; aoFechar: () => void; aoConvidar: (email: string) => void }) {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const valido = nome.trim().length >= 2 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const convidar = async () => {
    setEnviando(true);
    setErro(null);
    try {
      await api.post(`/v1/plataforma/escolas/${escola.id}/usuarios`, { nome: nome.trim(), email: email.trim(), papel });
      aoConvidar(email.trim());
      aoFechar();
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  };

  return (
    <Modal aberto aoFechar={aoFechar} rotulo={`Convidar ${PERFIL[papel].toLowerCase()}`} className="w-[480px]">
      <form
        className="flex flex-col gap-4 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (valido) void convidar();
        }}
      >
        <h2 className="m-0 text-xl font-extrabold">
          {PERFIL[papel]} de {escola.nome}
        </h2>
        <p className="m-0 text-[15px] leading-snug text-texto-2">
          {papel === 'ADMIN'
            ? 'Quem administra a cantina: vendas, produtos, Mercado Pago. Depois cadastra os operadores de caixa.'
            : 'Quem cuida dos alunos na escola: cadastro, turmas, carteirinhas e responsáveis.'}
        </p>
        <label className={cx.rotulo}>
          Nome
          <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} maxLength={120} className={cx.campo} />
        </label>
        <label className={cx.rotulo}>
          E-mail
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={190} className={cx.campo} />
        </label>
        {erro !== null && <MensagemErro erro={erro} />}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={!valido || enviando} className={cx.botaoPrimario}>
            {enviando ? 'Enviando…' : 'Enviar convite'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ModalRenomear({ escola, aoFechar, aoSalvar }: { escola: EscolaPlataforma; aoFechar: () => void; aoSalvar: () => void }) {
  const [nome, setNome] = useState(escola.nome);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const valido = nome.trim().length >= 2 && nome.trim() !== escola.nome;
  return (
    <Modal aberto aoFechar={aoFechar} rotulo="Renomear escola" className="w-[460px]">
      <form
        className="flex flex-col gap-4 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valido) return;
          setEnviando(true);
          setErro(null);
          api
            .patch(`/v1/plataforma/escolas/${escola.id}`, { nome: nome.trim() })
            .then(() => (aoSalvar(), aoFechar()))
            .catch((x: unknown) => (setErro(x), setEnviando(false)));
        }}
      >
        <h2 className="m-0 text-xl font-extrabold">Renomear escola</h2>
        <label className={cx.rotulo}>
          Nome
          <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} maxLength={150} className={cx.campo} />
        </label>
        <p className="m-0 text-[13px] text-texto-3">O identificador ({escola.slug}) não muda.</p>
        {erro !== null && <MensagemErro erro={erro} />}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={!valido || enviando} className={cx.botaoPrimario}>
            {enviando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

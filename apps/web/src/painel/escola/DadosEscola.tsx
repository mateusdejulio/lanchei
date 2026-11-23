// Dados da escola (etapa6 §5.6): nome e fuso horário. É a Diretoria quem
// edita (a API recusa os campos de pagamento, que são da Cantina).
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { formatarHora, type DadosEscola } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { chavesPainel, useEscola } from '../consultas';
import { opcoesDeFuso } from '../fusos';
import { CabecalhoPagina, Carregando, cx, MensagemErro, MensagemOk } from '../ui';

export function DadosDaEscola() {
  const escola = useEscola();
  return (
    <>
      <CabecalhoPagina titulo="Dados da escola" />
      {escola.isLoading && <Carregando />}
      {escola.isError && <MensagemErro erro={escola.error} />}
      {/* key: se os dados mudarem no servidor, o formulário recomeça com eles. */}
      {escola.data && <Formulario key={JSON.stringify(escola.data.escola)} escola={escola.data.escola} />}
    </>
  );
}

function Formulario({ escola }: { escola: DadosEscola }) {
  const qc = useQueryClient();
  const [nome, setNome] = useState(escola.nome);
  const [fuso, setFuso] = useState(escola.timezone);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [salvo, setSalvo] = useState(false);
  const mudou = nome.trim() !== escola.nome || fuso !== escola.timezone;
  const valido = nome.trim().length >= 2 && mudou;

  const salvar = async () => {
    setEnviando(true);
    setErro(null);
    try {
      // Só o que mudou (a API audita campo a campo).
      await api.patch('/v1/admin/escola', {
        ...(nome.trim() !== escola.nome ? { nome: nome.trim() } : {}),
        ...(fuso !== escola.timezone ? { timezone: fuso } : {}),
      });
      setSalvo(true);
      // Com o fuso novo, tudo que mostra data/"hoje" precisa recarregar.
      await qc.invalidateQueries({ queryKey: ['admin'] });
    } catch (e) {
      setErro(e);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form
      className={`${cx.cartao} flex max-w-[640px] flex-col gap-4 p-5`}
      onSubmit={(e) => {
        e.preventDefault();
        if (valido) void salvar();
      }}
    >
      {salvo && <MensagemOk>Dados salvos.</MensagemOk>}
      <label className={cx.rotulo}>
        Nome da escola (aparece nas carteirinhas, nos e-mails e no app dos pais)
        <input value={nome} onChange={(e) => (setNome(e.target.value), setSalvo(false))} maxLength={150} className={cx.campo} />
      </label>
      <label className={cx.rotulo}>
        Fuso horário
        <select value={fuso} onChange={(e) => (setFuso(e.target.value), setSalvo(false))} className={cx.campo}>
          {opcoesDeFuso(escola.timezone).map((f) => (
            <option key={f.valor} value={f.valor}>
              {f.rotulo}
            </option>
          ))}
        </select>
        <span className="text-[13px] font-semibold text-texto-3">
          Agora são {formatarHora(new Date(), fuso)} neste fuso. Ele define o que é "hoje" para o limite diário dos pais, o resumo do dia e os extratos.
        </span>
      </label>
      <p className="m-0 text-[15px] text-texto-2">Identificador da escola no Lanchei: {escola.slug} (definido pela plataforma)</p>
      {erro !== null && <MensagemErro erro={erro} />}
      <button type="submit" disabled={!valido || enviando} className={`${cx.botaoPrimario} self-start`}>
        {enviando ? 'Salvando…' : 'Salvar'}
      </button>
    </form>
  );
}

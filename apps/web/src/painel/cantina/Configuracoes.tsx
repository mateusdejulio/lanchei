// Configurações da Cantina (etapa6 §4.8):
//   - Mercado Pago: status da conexão + "Conectar conta da cantina" (OAuth,
//     etapa4 §4.4). O botão pede à API a URL de autorização (com o "state"
//     assinado) e leva o navegador até o Mercado Pago. Na volta, a API
//     redireciona para cá com ?mp=conectado ou ?mp=erro&motivo=CODIGO.
//   - Depósitos: mínimo e máximo que os pais podem depositar por Pix.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { formatarCentavos, formatarData, type DadosEscola } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { chavesCantina, chavesPainel, useEscola, useFuso, useStatusMercadoPago } from '../consultas';
import { CampoDinheiro } from '../compartilhado/CampoDinheiro';
import { mensagemRetornoMp } from '../textos';
import { CabecalhoPagina, Carregando, cx, FaixaAlerta, MensagemErro, MensagemOk, Selo } from '../ui';

/** Limites da API para o mínimo e o máximo de depósito: R$ 1,00 a R$ 5.000,00. */
const DEPOSITO_LIMITE_MIN = 100;
const DEPOSITO_LIMITE_MAX = 500_000;

export function ConfiguracoesCantina() {
  const [params, setParams] = useSearchParams();
  // Guarda o retorno do OAuth e limpa a URL (recarregar a página não repete a mensagem).
  const [retorno] = useState(() => ({ mp: params.get('mp'), motivo: params.get('motivo') }));
  const qc = useQueryClient();
  useEffect(() => {
    if (retorno.mp) {
      setParams({}, { replace: true });
      void qc.invalidateQueries({ queryKey: chavesCantina.mercadoPago });
      void qc.invalidateQueries({ queryKey: chavesPainel.resumo });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const escola = useEscola();

  return (
    <>
      <CabecalhoPagina titulo="Configurações" />
      {retorno.mp === 'conectado' && <MensagemOk>Conta do Mercado Pago conectada. Os pais já podem depositar por Pix.</MensagemOk>}
      {retorno.mp === 'erro' && <MensagemErro>{mensagemRetornoMp(retorno.motivo)}</MensagemErro>}
      <MercadoPago />
      {escola.isLoading && <Carregando />}
      {escola.isError && <MensagemErro erro={escola.error} />}
      {escola.data && <LimitesDeposito escola={escola.data.escola} />}
    </>
  );
}

function MercadoPago() {
  const fuso = useFuso();
  const status = useStatusMercadoPago();
  const [abrindo, setAbrindo] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const s = status.data;

  const conectar = async () => {
    setAbrindo(true);
    setErro(null);
    try {
      const { url } = await api.post<{ url: string }>('/v1/admin/mercadopago/conectar');
      // Sai do painel e vai para o Mercado Pago; a volta é pelo callback da API.
      window.location.assign(url);
    } catch (e) {
      setErro(e);
      setAbrindo(false);
    }
  };

  return (
    <section className={`${cx.cartao} flex flex-col gap-3 p-5`} aria-labelledby="titulo-mp">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="titulo-mp" className="m-0 grow text-lg font-extrabold">
          Mercado Pago (recebimento dos Pix)
        </h2>
        {s && <Selo tom={s.conectado ? (s.expirando ? 'aviso' : 'ok') : 'erro'}>{s.conectado ? (s.expirando ? 'Expirando' : 'Conectado') : 'Desconectado'}</Selo>}
      </div>
      {status.isLoading && <Carregando />}
      {status.isError && <MensagemErro erro={status.error} />}
      {s && (
        <>
          <p className="m-0 text-[15px] leading-snug text-texto-2">
            O Pix dos pais cai direto na conta do Mercado Pago da cantina. O Lanchei só registra o crédito no saldo do aluno; não guarda dinheiro de ninguém.
          </p>
          {s.conectado && (
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[15px]">
              <dt className="font-semibold text-texto-3">Conta</dt>
              <dd className="m-0">ID {s.mpUserId}</dd>
              {s.conectadoEm && (
                <>
                  <dt className="font-semibold text-texto-3">Conectada em</dt>
                  <dd className="m-0">{formatarData(s.conectadoEm, fuso)}</dd>
                </>
              )}
              {s.tokenExpiraEm && (
                <>
                  <dt className="font-semibold text-texto-3">Autorização vale até</dt>
                  <dd className="m-0">{formatarData(s.tokenExpiraEm, fuso)} (renovada automaticamente)</dd>
                </>
              )}
            </dl>
          )}
          {s.conectado && s.expirando && (
            <FaixaAlerta>A renovação automática da autorização está falhando. Conecte a conta de novo para os Pix não pararem.</FaixaAlerta>
          )}
          {!s.configurado ? (
            <p className="m-0 rounded-xl bg-neutro px-4 py-2.5 text-[15px] font-semibold text-texto-2">
              A integração com o Mercado Pago ainda não foi ativada na plataforma Lanchei. Fale com o suporte.
            </p>
          ) : (
            <button type="button" onClick={() => void conectar()} disabled={abrindo} className={`${s.conectado ? cx.botaoSecundario : cx.botaoPrimario} self-start`}>
              {abrindo ? 'Abrindo o Mercado Pago…' : s.conectado ? 'Conectar de novo' : 'Conectar conta da cantina'}
            </button>
          )}
          {!s.conectado && s.configurado && (
            <p className="m-0 text-[13px] text-texto-3">Você vai entrar no Mercado Pago com a conta da cantina e autorizar o Lanchei a criar cobranças Pix nela.</p>
          )}
          {erro !== null && <MensagemErro erro={erro} />}
        </>
      )}
    </section>
  );
}

function LimitesDeposito({ escola }: { escola: DadosEscola }) {
  const qc = useQueryClient();
  const [min, setMin] = useState<number | null>(escola.depositoMinCentavos);
  const [max, setMax] = useState<number | null>(escola.depositoMaxCentavos);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [salvo, setSalvo] = useState(false);

  const mudou = min !== escola.depositoMinCentavos || max !== escola.depositoMaxCentavos;
  const ordemOk = min === null || max === null || min <= max;
  const valido = min !== null && max !== null && ordemOk && mudou;

  const salvar = async () => {
    if (!valido) return;
    setEnviando(true);
    setErro(null);
    setSalvo(false);
    try {
      await api.patch('/v1/admin/escola', { depositoMinCentavos: min, depositoMaxCentavos: max });
      await qc.invalidateQueries({ queryKey: chavesPainel.escola });
      setSalvo(true);
    } catch (e) {
      setErro(e);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className={`${cx.cartao} flex flex-col gap-3 p-5`} aria-labelledby="titulo-dep">
      <h2 id="titulo-dep" className="m-0 text-lg font-extrabold">
        Depósitos dos pais
      </h2>
      <p className="m-0 text-[15px] leading-snug text-texto-2">
        Valores aceitos em cada Pix. Agora: de {formatarCentavos(escola.depositoMinCentavos)} a {formatarCentavos(escola.depositoMaxCentavos)}. O máximo
        também protege contra erro de digitação dos pais.
      </p>
      <form
        className="flex flex-wrap items-start gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void salvar();
        }}
      >
        <CampoDinheiro
          rotulo="Mínimo por depósito"
          inicial={escola.depositoMinCentavos}
          aoMudar={(c) => (setMin(c), setSalvo(false))}
          min={DEPOSITO_LIMITE_MIN}
          max={DEPOSITO_LIMITE_MAX}
          className="flex-[1_1_180px] sm:flex-[0_1_220px]"
        />
        <CampoDinheiro
          rotulo="Máximo por depósito"
          inicial={escola.depositoMaxCentavos}
          aoMudar={(c) => (setMax(c), setSalvo(false))}
          min={DEPOSITO_LIMITE_MIN}
          max={DEPOSITO_LIMITE_MAX}
          className="flex-[1_1_180px] sm:flex-[0_1_220px]"
        />
        <button type="submit" disabled={!valido || enviando} className={`${cx.botaoPrimario} sm:mt-[22px]`}>
          {enviando ? 'Salvando…' : 'Salvar'}
        </button>
      </form>
      {!ordemOk && <MensagemErro>O mínimo não pode ser maior que o máximo.</MensagemErro>}
      {erro !== null && <MensagemErro erro={erro} />}
      {salvo && <MensagemOk>Limites salvos. Valem para os próximos Pix.</MensagemOk>}
    </section>
  );
}

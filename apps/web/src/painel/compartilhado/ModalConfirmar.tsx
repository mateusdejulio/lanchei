// Confirmação de ação sensível (desvincular, revogar, emitir nova carteirinha,
// inativar...). Com `pedirMotivo`, o motivo vira obrigatório (mín. 3 letras,
// como na API) e vai para a auditoria.
import { useState, type ReactNode } from 'react';
import { Modal } from '../../compartilhado/ui/Modal';
import { cx, MensagemErro } from '../ui';

interface Props {
  titulo: string;
  children?: ReactNode;
  rotuloBotao: string;
  perigo?: boolean;
  pedirMotivo?: { rotulo: string; exemplo?: string };
  aoConfirmar: (motivo: string) => Promise<unknown>;
  aoFechar: () => void;
}

export function ModalConfirmar({ titulo, children, rotuloBotao, perigo = false, pedirMotivo, aoConfirmar, aoFechar }: Props) {
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const valido = !pedirMotivo || motivo.trim().length >= 3;

  const confirmar = async () => {
    setEnviando(true);
    setErro(null);
    try {
      await aoConfirmar(motivo.trim());
      aoFechar();
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  };

  return (
    <Modal aberto aoFechar={aoFechar} rotulo={titulo} className="w-[480px]">
      <form
        className="flex flex-col gap-4 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (valido) void confirmar();
        }}
      >
        <h2 className="m-0 text-xl font-extrabold">{titulo}</h2>
        {children && <div className="flex flex-col gap-2 text-[15px] leading-snug text-texto-2">{children}</div>}
        {pedirMotivo && (
          <label className={cx.rotulo}>
            {pedirMotivo.rotulo}
            <input autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={255} placeholder={pedirMotivo.exemplo} className={cx.campo} />
          </label>
        )}
        {erro !== null && <MensagemErro erro={erro} />}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={!valido || enviando} className={perigo ? cx.botaoPerigo : cx.botaoPrimario}>
            {enviando ? 'Aguarde…' : rotuloBotao}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// Impressão das carteirinhas (etapa6 §5.5): A4 com 8 cartões de 85,6 × 54 mm
// (o tamanho de um cartão de banco), 2 colunas × 4 linhas, com linhas de corte.
// Cada cartão: escola, foto, nome, turma e o QR grande (33 mm, nível M).
//
// Tudo em milímetros: na impressão, "mm" do CSS é milímetro de verdade
// (desde que a pessoa imprima em "Tamanho real"/100%, o que o aviso lembra).
import type { CarteirinhaParaImprimir } from '@lanchei/shared';
import { useFotoAluno } from '../../caixa/fotoAluno';
import { iniciais } from '../../compartilhado/sessao';
import { CodigoQr } from '../qr';
import { AreaImpressao } from './AreaImpressao';

const POR_FOLHA = 8;

interface Props {
  itens: CarteirinhaParaImprimir[];
  escola: string;
  aoFechar: () => void;
}

export function ImpressaoCarteirinhas({ itens, escola, aoFechar }: Props) {
  const folhas: CarteirinhaParaImprimir[][] = [];
  for (let i = 0; i < itens.length; i += POR_FOLHA) folhas.push(itens.slice(i, i + POR_FOLHA));

  const fechar = () => {
    // O QR some ao fechar: confirma antes, para ninguém perder a impressão sem querer.
    if (window.confirm('Já imprimiu ou salvou o PDF? Depois de fechar, será preciso emitir de novo.')) aoFechar();
  };

  return (
    <AreaImpressao
      titulo={itens.length === 1 ? `Carteirinha de ${itens[0]!.nome}` : `${itens.length} carteirinhas`}
      aoFechar={fechar}
      aviso={
        <p role="alert" className="m-0 rounded-xl bg-aviso px-4 py-2.5 text-[15px] font-semibold text-alerta-texto">
          Imprima ou salve o PDF agora. Se fechar esta página, será preciso emitir de novo (as anteriores param de funcionar). Na impressora, use
          tamanho real (100%).
        </p>
      }
    >
      {folhas.map((folha, i) => (
        <section key={i} aria-label={`Folha ${i + 1} de ${folhas.length}`} className="folha-a4 folha-fixa flex flex-col items-center">
          {/* 2 × 85,6 = 171,2 mm de largura; 4 × 54 = 216 mm de altura. */}
          <div className="grid" style={{ gridTemplateColumns: 'repeat(2, 85.6mm)', gridAutoRows: '54mm', marginTop: '12mm' }}>
            {folha.map((c) => (
              <Cartao key={c.alunoId} c={c} escola={escola} />
            ))}
          </div>
          <p className="m-0 text-center" style={{ marginTop: '8mm', fontSize: '9pt', color: '#333', maxWidth: '150mm' }}>
            Recorte nas linhas tracejadas. Dica: plastifique com plástico <strong>fosco</strong>. O brilhante reflete a luz e atrapalha a câmera do
            caixa.
          </p>
        </section>
      ))}
    </AreaImpressao>
  );
}

function Cartao({ c, escola }: { c: CarteirinhaParaImprimir; escola: string }) {
  return (
    <div
      className="flex items-center"
      style={{ boxSizing: 'border-box', border: '0.2mm dashed #888', padding: '3.5mm', gap: '3mm', fontFamily: 'var(--font-sans)', color: '#000' }}
    >
      <div className="flex min-w-0 grow flex-col" style={{ gap: '1.6mm', height: '100%' }}>
        <div className="flex items-center" style={{ gap: '1.5mm' }}>
          <span className="flex shrink-0 items-center justify-center bg-marca text-white" style={{ width: '5mm', height: '5mm', borderRadius: '1.4mm' }}>
            <svg width="3.2mm" height="3.2mm" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 11h16" />
              <path d="M5 11a7 7 0 0 1 14 0" />
              <path d="M4 15h16l-1.5 4h-13z" />
            </svg>
          </span>
          <span className="truncate font-bold" style={{ fontSize: '7pt' }}>
            {escola}
          </span>
        </div>
        <FotoCartao c={c} />
        <span className="font-extrabold" style={{ fontSize: '9pt', lineHeight: 1.15, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {c.nome}
        </span>
        <span className="font-semibold" style={{ fontSize: '7.5pt', color: '#333' }}>
          {c.turma ?? ''}
        </span>
      </div>
      <CodigoQr texto={c.qrConteudo} tamanho="33mm" rotulo={`QR Code da carteirinha de ${c.nome}`} />
    </div>
  );
}

function FotoCartao({ c }: { c: CarteirinhaParaImprimir }) {
  // Sem foto cadastrada: não baixa nada (e não gera auditoria); mostra as iniciais.
  const foto = useFotoAluno(c.temFoto ? c.alunoId : null, 'admin');
  const estilo = { width: '19mm', height: '19mm', borderRadius: '2mm' };
  if (foto.tipo === 'OK') return <img src={foto.url} alt="" style={{ ...estilo, objectFit: 'cover' }} />;
  return (
    <span className="flex items-center justify-center font-bold" style={{ ...estilo, background: '#e6e8e3', fontSize: '11pt', color: '#444' }}>
      {iniciais(c.nome)}
    </span>
  );
}

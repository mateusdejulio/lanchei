// QR Code da carteirinha, gerado NO NAVEGADOR (etapa6 §5.5): o conteúdo do
// QR só existe na resposta da emissão e não pode ir para nenhum serviço de
// fora. O pacote `qrcode` calcula os "módulos" (os quadradinhos) e nós
// desenhamos um SVG: vetorial, sai nítido em qualquer impressora.
//
// Nível de correção M (≈15%): aguenta um risco ou um reflexo no plástico
// sem deixar o código grande demais para os 30 mm da carteirinha.
import QRCode from 'qrcode';

/** Margem branca ("quiet zone") exigida pela norma do QR: 4 módulos de cada lado. */
export const MARGEM_QR = 4;

/**
 * Texto → caminho SVG com os módulos escuros. Junta os módulos vizinhos da
 * mesma linha num retângulo só (bem menos elementos para o navegador desenhar).
 */
export function desenharQr(texto: string): { lado: number; caminho: string } {
  const { modules } = QRCode.create(texto, { errorCorrectionLevel: 'M' });
  const n = modules.size;
  let caminho = '';
  for (let linha = 0; linha < n; linha++) {
    let coluna = 0;
    while (coluna < n) {
      if (!modules.get(linha, coluna)) {
        coluna++;
        continue;
      }
      const inicio = coluna;
      while (coluna < n && modules.get(linha, coluna)) coluna++;
      caminho += `M${inicio + MARGEM_QR} ${linha + MARGEM_QR}h${coluna - inicio}v1h-${coluna - inicio}z`;
    }
  }
  return { lado: n + 2 * MARGEM_QR, caminho };
}

export function CodigoQr({ texto, tamanho, rotulo }: { texto: string; tamanho: string; rotulo: string }) {
  const { lado, caminho } = desenharQr(texto);
  return (
    <svg
      role="img"
      aria-label={rotulo}
      viewBox={`0 0 ${lado} ${lado}`}
      width={tamanho}
      height={tamanho}
      // crispEdges: sem "borrão" entre os módulos (a câmera lê melhor).
      shapeRendering="crispEdges"
      style={{ display: 'block' }}
    >
      <rect width={lado} height={lado} fill="#fff" />
      <path d={caminho} fill="#000" />
    </svg>
  );
}

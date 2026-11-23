// @vitest-environment node
// QR da carteirinha: o SVG que desenhamos é LIDO pelo mesmo ZXing do caixa?
//
// Sem navegador: "rasterizamos" o caminho SVG (cada "M x y h N v1 h-N z" é um
// retângulo de módulos), montamos um BMP em memória e entregamos ao ZXing.
// Se o desenho tiver qualquer módulo fora do lugar, a leitura falha.
import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import { desenharQr, MARGEM_QR } from '../src/painel/qr';

const require = createRequire(import.meta.url);
prepareZXingModule({
  // O .wasm local (o padrão do pacote baixaria da internet).
  overrides: { wasmBinary: readFileSync(require.resolve('zxing-wasm/reader/zxing_reader.wasm')).buffer as ArrayBuffer },
  fireImmediately: true,
});

/** Caminho SVG → matriz de módulos (true = escuro). */
function modulos(caminho: string, lado: number): boolean[][] {
  const m = Array.from({ length: lado }, () => Array<boolean>(lado).fill(false));
  for (const [, x, y, n] of caminho.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) {
    for (let i = 0; i < Number(n); i++) m[Number(y)]![Number(x) + i] = true;
  }
  return m;
}

/** Matriz → BMP 24 bits (escala: cada módulo vira `escala` × `escala` pixels). */
function bmp(m: boolean[][], escala: number): Blob {
  const lado = m.length * escala;
  const linha = Math.ceil((lado * 3) / 4) * 4; // cada linha do BMP tem múltiplo de 4 bytes
  const buf = Buffer.alloc(54 + linha * lado, 0xff);
  buf.write('BM', 0);
  buf.writeUInt32LE(buf.length, 2);
  buf.writeUInt32LE(54, 10);
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(lado, 18);
  buf.writeInt32LE(-lado, 22); // altura negativa = de cima para baixo
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(24, 28);
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      if (m[Math.floor(y / escala)]![Math.floor(x / escala)]) buf.fill(0, 54 + y * linha + x * 3, 54 + y * linha + x * 3 + 3);
    }
  }
  return new Blob([buf], { type: 'image/bmp' });
}

describe('QR da carteirinha', () => {
  // Formato real: "LCH1." + token de 128 bits em base64url (como o db:demo imprime).
  const conteudo = 'LCH1.yx1iDdesqVhQeD4tnra7Bg';

  it('o SVG desenhado é lido pelo ZXing (o mesmo leitor do caixa)', async () => {
    const { lado, caminho } = desenharQr(conteudo);
    const lidos = await readBarcodes(bmp(modulos(caminho, lado), 6), { formats: ['QRCode'] });
    expect(lidos.map((l) => l.text)).toEqual([conteudo]);
    // Nível de correção M (etapa6 §5.5).
    expect(lidos[0]!.ecLevel).toBe('M');
  });

  it('tem a margem branca de 4 módulos e cabe com folga em 33 mm', () => {
    const { lado, caminho } = desenharQr(conteudo);
    const m = modulos(caminho, lado);
    for (let i = 0; i < MARGEM_QR; i++) {
      expect(m[i]!.some(Boolean)).toBe(false);
      expect(m[lado - 1 - i]!.some(Boolean)).toBe(false);
    }
    // Módulo ≥ 0,8 mm: bem acima do mínimo que uma câmera de tablet lê a ~20 cm.
    expect(33 / lado).toBeGreaterThan(0.8);
  });
});

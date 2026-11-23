// Baixar um arquivo da API (CSV). Não dá para usar um <a href> direto: a
// rota pede o token no header. Então baixamos com o cliente autenticado e
// entregamos ao navegador por um endereço local temporário (objectURL).
import type { OpcoesRequisicao } from '@lanchei/shared';
import { api } from '../compartilhado/api';

export async function baixarArquivo(rota: string, nomeArquivo: string, query?: OpcoesRequisicao['query']) {
  const blob = await api.get<Blob>(rota, { query, resposta: 'blob', timeoutMs: 60_000 });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  document.body.append(a);
  a.click();
  a.remove();
  // Dá tempo de o navegador começar o download antes de liberar a memória.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

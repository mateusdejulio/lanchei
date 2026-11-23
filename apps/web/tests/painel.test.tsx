// Painel (Etapa 6): períodos do histórico, rótulos, impressão das
// carteirinhas (8 por folha) e o redirecionamento de cada papel.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Papel, UsuarioLogado } from '@lanchei/shared';
import { mesDe, ultimoDia, ultimosMeses } from '../src/painel/periodos';
import { descricaoDoExtrato, seloCarteirinha, textoResponsaveis, valorDoExtrato } from '../src/painel/textos';
import { textoAlerta } from '../src/painel/cantina/Inicio';
import { ImpressaoCarteirinhas } from '../src/painel/compartilhado/ImpressaoCarteirinhas';

// Nada de rede nos testes: toda requisição fica "carregando" para sempre.
vi.mock('../src/compartilhado/api', () => ({
  api: { get: () => new Promise(() => undefined), restaurarSessao: () => Promise.resolve(false) },
  aoEncerrarSessao: () => () => undefined,
}));

// Sessão controlada pelo teste.
let usuarioAtual: UsuarioLogado | null = null;
vi.mock('../src/compartilhado/sessao', async (original) => ({
  ...(await original<typeof import('../src/compartilhado/sessao')>()),
  useSessao: () => ({ carregando: false, usuario: usuarioAtual, entrar: vi.fn(), sair: vi.fn() }),
}));

describe('períodos do histórico', () => {
  it('último dia do mês, com fevereiro bissexto', () => {
    expect(ultimoDia(2026, 11)).toBe(30);
    expect(ultimoDia(2026, 12)).toBe(31);
    expect(ultimoDia(2028, 2)).toBe(29);
    expect(ultimoDia(2026, 2)).toBe(28);
  });

  it('meses do atual para trás, virando o ano', () => {
    const m = ultimosMeses('2026-02-15', 3);
    expect(m.map((x) => x.valor)).toEqual(['2026-02', '2026-01', '2025-12']);
    expect(m[0]).toEqual({ valor: '2026-02', rotulo: 'Fevereiro de 2026', de: '2026-02-01', ate: '2026-02-28' });
    expect(mesDe(2025, 12).ate).toBe('2025-12-31');
  });
});

describe('rótulos do painel', () => {
  it('carteirinha: ativa, bloqueada pelos pais, sem carteirinha', () => {
    expect(seloCarteirinha('ATIVA')).toEqual({ texto: 'Ativa', tom: 'ok' });
    expect(seloCarteirinha('BLOQUEADA')).toEqual({ texto: 'Bloqueada pelos pais', tom: 'erro' });
    expect(seloCarteirinha(null)).toEqual({ texto: 'Sem carteirinha', tom: 'aviso' });
  });

  it('responsáveis, como no canvas', () => {
    const r = (qtdResponsaveis: number, qtdConvitesPendentes: number, qtdConvitesVencidos = 0) =>
      textoResponsaveis({ qtdResponsaveis, qtdConvitesPendentes, qtdConvitesVencidos });
    expect(r(2, 0)).toEqual({ texto: '2 vinculados', falta: false });
    expect(r(1, 1)).toEqual({ texto: '1 vinculado · 1 convite', falta: false });
    expect(r(0, 1)).toEqual({ texto: '1 convite pendente', falta: true });
    expect(r(0, 0, 1)).toEqual({ texto: 'Convite vencido', falta: true });
    expect(r(0, 0)).toEqual({ texto: 'Nenhum', falta: true });
  });

  it('valor do extrato com sinal; recusada não cobra nada', () => {
    expect(valorDoExtrato('COMPRA', -1800)).toBe('− R$ 18,00');
    expect(valorDoExtrato('DEPOSITO', 5000)).toBe('+ R$ 50,00');
    expect(valorDoExtrato('RECUSADA', 1200)).toBe('—');
  });

  it('descrição: itens da compra; motivo da recusada', () => {
    const base = { descricao: null, motivoRecusa: null, itens: [] };
    expect(descricaoDoExtrato({ ...base, tipo: 'COMPRA', itens: [{ nome: 'Coxinha', quantidade: 1 }, { nome: 'Água 500 ml', quantidade: 2 }] })).toBe(
      '1x Coxinha, 2x Água 500 ml',
    );
    expect(descricaoDoExtrato({ ...base, tipo: 'RECUSADA', motivoRecusa: 'LIMITE_DIARIO' })).toBe('Limite diário atingido · nada cobrado');
    expect(descricaoDoExtrato({ ...base, tipo: 'DEPOSITO' })).toBe('Pix pelo app');
    expect(descricaoDoExtrato({ ...base, tipo: 'ESTORNO', descricao: 'Estorno: item errado' })).toBe('Estorno: item errado');
  });

  it('alerta de Pix devolvido com a quantidade (singular e plural)', () => {
    expect(textoAlerta({ tipo: 'DEPOSITO_DEVOLVIDO', quantidade: 1, mensagem: 'x' })).toMatch(/^1 Pix foi devolvido/);
    expect(textoAlerta({ tipo: 'DEPOSITO_DEVOLVIDO', quantidade: 3, mensagem: 'x' })).toMatch(/^3 Pix foram devolvidos/);
    expect(textoAlerta({ tipo: 'MP_DESCONECTADO', mensagem: 'Conecte a conta.' })).toBe('Conecte a conta.');
  });
});

describe('impressão das carteirinhas', () => {
  it('8 por folha A4: 9 carteirinhas = 2 folhas (8 + 1), cada uma com o QR', () => {
    const itens = Array.from({ length: 9 }, (_, i) => ({
      alunoId: i + 1,
      nome: `Aluno ${i + 1}`,
      turma: '7º B',
      temFoto: false,
      qrConteudo: `LCH1.token${i + 1}`,
    }));
    render(<ImpressaoCarteirinhas itens={itens} escola="Escola Demonstração" aoFechar={() => undefined} />);
    const folhas = screen.getAllByRole('region', { name: /^Folha/ });
    expect(folhas).toHaveLength(2);
    expect(folhas[0]!.querySelectorAll('svg[role="img"]')).toHaveLength(8);
    expect(folhas[1]!.querySelectorAll('svg[role="img"]')).toHaveLength(1);
    // O aviso de que o QR some ao fechar (etapa6 §5.5).
    expect(screen.getByRole('alert')).toHaveTextContent('Se fechar esta página, será preciso emitir de novo');
  });
});

describe('cada papel vai para a sua área', () => {
  const usuario = (papel: Papel): UsuarioLogado => ({ id: 1, nome: 'Fulana', papel, escola: { id: 1, nome: 'Escola' } });

  async function abrir(caminho: string) {
    const { rotas } = await import('../src/rotas');
    const roteador = createMemoryRouter(rotas, { initialEntries: [caminho] });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={roteador} />
      </QueryClientProvider>,
    );
    return roteador;
  }

  beforeEach(() => {
    usuarioAtual = null;
  });

  it.each([
    ['OPERADOR', '/caixa'],
    ['ADMIN', '/painel/cantina'],
    ['ESCOLA', '/painel/escola'],
    ['SUPERADMIN', '/painel/plataforma'],
  ] as const)('%s abre "/" e cai em %s', async (papel, destino) => {
    usuarioAtual = usuario(papel);
    const r = await abrir('/');
    expect(r.state.location.pathname).toBe(destino);
  });

  it('a Cantina não entra na área da Diretoria (e vice-versa)', async () => {
    usuarioAtual = usuario('ADMIN');
    expect((await abrir('/painel/escola/alunos')).state.location.pathname).toBe('/painel/cantina');
    usuarioAtual = usuario('ESCOLA');
    expect((await abrir('/painel/cantina')).state.location.pathname).toBe('/painel/escola');
    usuarioAtual = usuario('OPERADOR');
    expect((await abrir('/painel/cantina')).state.location.pathname).toBe('/caixa');
  });

  it('sem login, o painel manda para o login', async () => {
    expect((await abrir('/painel/escola')).state.location.pathname).toBe('/login');
  });

  it('o menu da Cantina tem as 8 seções, e o link do e-mail abre a ficha do aluno', async () => {
    usuarioAtual = usuario('ADMIN');
    const r = await abrir('/painel/cantina/alunos/7?aba=acoes');
    expect(r.state.location.pathname).toBe('/painel/cantina/alunos/7');
    const menu = screen.getByRole('navigation', { name: 'Menu da cantina' });
    const nomes = [...menu.querySelectorAll('a[aria-label]')].map((a) => a.getAttribute('aria-label'));
    expect(nomes).toEqual(['Início', 'Vendas', 'Produtos', 'Estoque', 'Alunos', 'Relatórios', 'Equipe', 'Configurações', 'Abrir caixa']);
  });

  it('o menu da Diretoria tem as 6 seções do canvas', async () => {
    usuarioAtual = usuario('ESCOLA');
    await abrir('/painel/escola');
    const menu = screen.getByRole('navigation', { name: 'Menu da diretoria' });
    const nomes = [...menu.querySelectorAll('a')].map((a) => a.getAttribute('aria-label'));
    expect(nomes).toEqual(['Início', 'Alunos', 'Turmas', 'Carteirinhas', 'Equipe', 'Dados da escola']);
  });
});

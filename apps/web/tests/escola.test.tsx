// Painel da Diretoria e da Plataforma (Etapa 6C): turmas (anos e destinos
// da virada de ano), importação (erros por linha e o assistente com a API
// simulada), identificador da escola, fusos e a equipe da Diretoria.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Turma } from '@lanchei/shared';
import { anosLetivos, turmasDeDestino } from '../src/painel/escola/Turmas';
import { errosPorLinha, ImportarCsv } from '../src/painel/escola/ImportarCsv';
import { slugDoNome, slugValido } from '../src/painel/plataforma/Escolas';
import { FUSOS_BRASIL, opcoesDeFuso } from '../src/painel/fusos';
import { EquipePainel, PAPEIS_CANTINA, PAPEIS_DIRETORIA } from '../src/painel/compartilhado/Equipe';

const post = vi.fn();
vi.mock('../src/compartilhado/api', () => ({
  api: { get: () => new Promise(() => undefined), post: (...a: unknown[]) => post(...a) },
}));
vi.mock('../src/compartilhado/sessao', async (original) => ({
  ...(await original<typeof import('../src/compartilhado/sessao')>()),
  useSessao: () => ({ carregando: false, usuario: { id: 1, nome: 'Rita', papel: 'ESCOLA', escola: { id: 1, nome: 'Escola' } }, entrar: vi.fn(), sair: vi.fn() }),
}));

const montar = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

const turma = (id: number, nome: string, anoLetivo: number, ativo = true): Turma => ({ id, nome, anoLetivo, ativo, qtdAlunos: 10 });

describe('turmas', () => {
  it('anos letivos: o atual sempre aparece, do mais novo para o mais velho, sem repetir', () => {
    expect(anosLetivos([turma(1, '7º A', 2025), turma(2, '7º B', 2025), turma(3, '8º A', 2027)], 2026)).toEqual([2027, 2026, 2025]);
    expect(anosLetivos([], 2026)).toEqual([2026]);
  });

  it('virada de ano: destinos do ano seguinte primeiro; nunca a origem nem turma desativada', () => {
    const origem = turma(1, '7º A', 2026);
    const destinos = turmasDeDestino(
      [origem, turma(2, '7º B', 2026), turma(3, '8º B', 2027), turma(4, '8º A', 2027), turma(5, '9º A', 2027, false), turma(6, '6º A', 2025)],
      origem,
    );
    expect(destinos.map((t) => t.nome)).toEqual(['8º A', '8º B', '7º B', '6º A']);
  });
});

describe('importação: erros da planilha', () => {
  it('agrupados por linha, em ordem, com o campo', () => {
    expect(
      errosPorLinha([
        { linha: 5, campo: 'email_responsavel_1', mensagem: 'E-mail inválido.' },
        { linha: 3, campo: 'matricula', mensagem: 'Matrícula repetida.' },
        { linha: 5, campo: 'nome', mensagem: 'Obrigatório.' },
      ]),
    ).toEqual([
      { linha: 3, problemas: ['matricula: Matrícula repetida.'] },
      { linha: 5, problemas: ['email_responsavel_1: E-mail inválido.', 'nome: Obrigatório.'] },
    ]);
  });
});

describe('assistente de importação (API simulada)', () => {
  beforeEach(() => post.mockReset());

  const escolherArquivo = async () => {
    const arquivo = new File(['nome;matricula;turma\n'], 'alunos.csv', { type: 'text/csv' });
    await userEvent.upload(screen.getByLabelText('Planilha CSV'), arquivo);
  };

  it('com erro: mostra a tabela por linha e NÃO oferece importar', async () => {
    post.mockResolvedValueOnce({ totalLinhas: 3, validos: 2, erros: [{ linha: 4, campo: 'turma', mensagem: 'Turma desativada.' }], turmasNovas: [] });
    montar(<ImportarCsv />);
    await escolherArquivo();
    expect(await screen.findByText('turma: Turma desativada.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Importar/ })).toBeNull();
    // Simulou de verdade: ?simular=true e o arquivo no campo "arquivo".
    const [rota, corpo, opcoes] = post.mock.calls[0]!;
    expect(rota).toBe('/v1/admin/alunos/importar');
    expect((corpo as FormData).get('arquivo')).toBeInstanceOf(File);
    expect(opcoes).toMatchObject({ query: { simular: true } });
  });

  it('sem erro: mostra as turmas novas, importa o MESMO arquivo e conclui', async () => {
    post
      .mockResolvedValueOnce({ totalLinhas: 2, validos: 2, erros: [], turmasNovas: ['6º C'] })
      .mockResolvedValueOnce({ importados: 2, turmasCriadas: ['6º C'], convitesCriados: 3 });
    montar(<ImportarCsv />);
    await escolherArquivo();
    expect((await screen.findByText(/Turmas que serão criadas/)).closest('p')).toHaveTextContent('Turmas que serão criadas: 6º C');
    await userEvent.click(screen.getByRole('button', { name: 'Importar 2 alunos' }));
    expect(await screen.findByText(/2 alunos importados/)).toHaveTextContent('3 convites enviados');
    const [, primeiro] = post.mock.calls[0]!;
    const [, segundo, opcoes] = post.mock.calls[1]!;
    expect((segundo as FormData).get('arquivo')).toBe((primeiro as FormData).get('arquivo'));
    expect(opcoes).toMatchObject({ query: undefined });
  });
});

describe('plataforma e dados da escola', () => {
  it('identificador da escola a partir do nome', () => {
    expect(slugDoNome('Colégio São José')).toBe('colegio-sao-jose');
    expect(slugDoNome('  E.E. Prof. Ana  (Unidade 2) ')).toBe('e-e-prof-ana-unidade-2');
    expect(slugValido('colegio-sao-jose')).toBe(true);
    expect(slugValido('Colegio')).toBe(false);
    expect(slugValido('a--b')).toBe(false);
    expect(slugValido('x')).toBe(false);
  });

  it('fusos: o atual sempre aparece, mesmo fora da lista do Brasil', () => {
    expect(opcoesDeFuso('America/Sao_Paulo')).toBe(FUSOS_BRASIL);
    expect(opcoesDeFuso('Europe/Lisbon')[0]).toEqual({ valor: 'Europe/Lisbon', rotulo: 'Europe/Lisbon' });
  });
});

describe('equipe', () => {
  it('Diretoria: o convite não oferece papel (só existe um); Cantina oferece os dois', async () => {
    const { unmount } = montar(<EquipePainel papeis={PAPEIS_DIRETORIA} />);
    await userEvent.click(screen.getByRole('button', { name: 'Convidar pessoa' }));
    // O jsdom não implementa showModal(): o conteúdo do <dialog> conta como oculto.
    expect(screen.getByRole('heading', { name: 'Convidar para a equipe', hidden: true })).toBeInTheDocument();
    expect(screen.queryAllByRole('radio', { hidden: true })).toHaveLength(0);
    unmount();

    montar(<EquipePainel papeis={PAPEIS_CANTINA} />);
    await userEvent.click(screen.getByRole('button', { name: 'Convidar pessoa' }));
    expect(screen.getAllByRole('radio', { hidden: true })).toHaveLength(2);
    expect(screen.getByRole('radio', { name: /Operador de caixa/, hidden: true })).toBeChecked();
  });
});

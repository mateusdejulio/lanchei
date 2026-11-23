// Painel da Cantina (Etapa 6B): CampoDinheiro (vírgula, colar valor,
// limites) e as regras puras das telas (venda manual, estoque, gráfico,
// confirmação do encerramento, retorno do Mercado Pago).
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CampoDinheiro, lerValorEmReais } from '../src/painel/compartilhado/CampoDinheiro';
import { previaDoEstoque } from '../src/painel/compartilhado/ModalMovimentoEstoque';
import { adicionarItem, chaveDaVenda, totalDaVendaManual } from '../src/painel/cantina/VendaManual';
import { largurasDasBarras } from '../src/painel/cantina/Relatorios';
import { nomeConfere } from '../src/painel/cantina/FichaAluno';
import { mensagemRetornoMp, quantidadeComSinal } from '../src/painel/textos';

vi.mock('../src/compartilhado/api', () => ({ api: { get: () => new Promise(() => undefined) } }));

describe('lerValorEmReais (texto do campo → centavos inteiros)', () => {
  it('vírgula brasileira, ponto de milhar e ponto decimal colado de outro lugar', () => {
    expect(lerValorEmReais('12,50').centavos).toBe(1250);
    expect(lerValorEmReais('12,5').centavos).toBe(1250);
    expect(lerValorEmReais('12').centavos).toBe(1200);
    expect(lerValorEmReais('1.234,56').centavos).toBe(123456);
    expect(lerValorEmReais('12.50').centavos).toBe(1250);
    expect(lerValorEmReais('0,10').centavos).toBe(10);
  });

  it('o clássico 0,1 + 0,2: nada de float no caminho', () => {
    // Com parseFloat, 0.29 * 100 = 28.999999999999996.
    expect(lerValorEmReais('0,29').centavos).toBe(29);
    expect(lerValorEmReais('1,15').centavos).toBe(115);
  });

  it('vazio não é erro; texto que não é valor é', () => {
    expect(lerValorEmReais('')).toEqual({ centavos: null, erro: null });
    expect(lerValorEmReais('12,345').erro).toMatch(/Valor inválido/);
    expect(lerValorEmReais('1,2,3').centavos).toBeNull();
    expect(lerValorEmReais('-5').centavos).toBeNull();
  });

  it('limites: fora deles não entrega centavos e explica em reais', () => {
    const lim = { min: 1, max: 100_000 };
    expect(lerValorEmReais('0,00', lim)).toEqual({ centavos: null, erro: 'O mínimo é R$ 0,01.' });
    expect(lerValorEmReais('1.000,01', lim)).toEqual({ centavos: null, erro: 'O máximo é R$ 1.000,00.' });
    expect(lerValorEmReais('1.000,00', lim).centavos).toBe(100_000);
  });
});

describe('<CampoDinheiro>', () => {
  it('digitando com vírgula: entrega centavos e formata ao sair do campo', async () => {
    const aoMudar = vi.fn();
    render(<CampoDinheiro rotulo="Preço" aoMudar={aoMudar} />);
    const campo = screen.getByLabelText('Preço');
    await userEvent.type(campo, '12,5');
    expect(aoMudar).toHaveBeenLastCalledWith(1250);
    await userEvent.tab();
    expect(campo).toHaveValue('12,50');
  });

  it('colando "R$ 1.234,56": o "R$" e o espaço somem, o valor fica', () => {
    const aoMudar = vi.fn();
    render(<CampoDinheiro rotulo="Valor" aoMudar={aoMudar} />);
    const campo = screen.getByLabelText('Valor');
    fireEvent.change(campo, { target: { value: 'R$ 1.234,56' } });
    expect(campo).toHaveValue('1.234,56');
    expect(aoMudar).toHaveBeenLastCalledWith(123456);
  });

  it('letras não entram; fora do limite avisa só depois de sair do campo', async () => {
    const aoMudar = vi.fn();
    render(<CampoDinheiro rotulo="Máximo" aoMudar={aoMudar} min={100} max={500_000} />);
    const campo = screen.getByLabelText('Máximo');
    await userEvent.type(campo, 'abc9999');
    expect(campo).toHaveValue('9999');
    expect(aoMudar).toHaveBeenLastCalledWith(null);
    expect(screen.queryByRole('alert')).toBeNull(); // não grita no meio da digitação
    await userEvent.tab();
    expect(screen.getByRole('alert')).toHaveTextContent('O máximo é R$ 5.000,00.');
    expect(campo).toHaveAttribute('aria-invalid', 'true');
  });

  it('valor inicial em centavos aparece em reais', () => {
    render(<CampoDinheiro rotulo="Mínimo" inicial={2500} aoMudar={() => undefined} />);
    expect(screen.getByLabelText('Mínimo')).toHaveValue('25,00');
  });
});

describe('venda manual', () => {
  const produtos = [
    { id: 1, precoCentavos: 650 },
    { id: 2, precoCentavos: 400 },
  ];

  it('total pelo preço atual de cada produto', () => {
    expect(totalDaVendaManual([{ produtoId: 1, quantidade: 2 }, { produtoId: 2, quantidade: 1 }], produtos)).toBe(1700);
    expect(totalDaVendaManual([], produtos)).toBe(0);
  });

  it('adicionar o mesmo produto soma a quantidade (máx. 50, como a API)', () => {
    let itens = adicionarItem([], 1, 2);
    itens = adicionarItem(itens, 1, 3);
    expect(itens).toEqual([{ produtoId: 1, quantidade: 5 }]);
    expect(adicionarItem(itens, 1, 99)).toEqual([{ produtoId: 1, quantidade: 50 }]);
  });

  it('Idempotency-Key: a mesma venda reenviada usa a mesma chave; outra venda, chave nova', () => {
    let n = 0;
    const nova = () => `chave-${++n}`;
    const a = chaveDaVenda(null, 'venda-A', nova);
    expect(chaveDaVenda(a, 'venda-A', nova)).toBe(a); // conexão caiu: reenviar não cobra em dobro
    expect(chaveDaVenda(a, 'venda-B', nova).chave).toBe('chave-2');
  });
});

describe('outras regras das telas', () => {
  it('prévia do estoque: entrada soma, perda subtrai, contagem substitui', () => {
    expect(previaDoEstoque('ENTRADA', 10, 5)).toBe(15);
    expect(previaDoEstoque('PERDA', 10, 3)).toBe(7);
    expect(previaDoEstoque('PERDA', 2, 3)).toBe(-1); // a tela bloqueia e sugere a contagem
    expect(previaDoEstoque('AJUSTE', 10, 0)).toBe(0);
    expect(previaDoEstoque('ENTRADA', 10, null)).toBeNull();
    expect(quantidadeComSinal(12)).toBe('+12');
    expect(quantidadeComSinal(-3)).toBe('−3');
  });

  it('barras do gráfico: proporcionais à maior, nunca invisíveis se > 0', () => {
    expect(largurasDasBarras([5000, 2500, 0])).toEqual([100, 50, 0]);
    expect(largurasDasBarras([100_000, 1])).toEqual([100, 2]);
    expect(largurasDasBarras([0, 0])).toEqual([0, 0]);
    expect(largurasDasBarras([])).toEqual([]);
  });

  it('encerramento: o nome confere sem ligar para acentos, maiúsculas e espaços', () => {
    expect(nomeConfere('joao  da silva ', 'João da Silva')).toBe(true);
    expect(nomeConfere('ANA BEATRIZ', 'Ana Beatriz')).toBe(true);
    expect(nomeConfere('Ana', 'Ana Beatriz')).toBe(false);
    expect(nomeConfere('', '')).toBe(false);
  });

  it('retorno do Mercado Pago: mensagem por código, com uma genérica para o resto', () => {
    expect(mensagemRetornoMp('AUTORIZACAO_NEGADA')).toMatch(/cancelada/);
    expect(mensagemRetornoMp('MP_CONTA_EM_USO')).toMatch(/outra escola/);
    expect(mensagemRetornoMp('ALGO_NOVO')).toMatch(/Não foi possível conectar/);
    expect(mensagemRetornoMp(null)).toMatch(/Não foi possível conectar/);
  });
});

// Produtos da Cantina (etapa6 §4.3): categorias em abas e produtos (nome,
// preço, categoria, ativo, controla estoque, mínimo). Nada é excluído:
// pedidos antigos e bloqueios dos pais apontam para estes registros, então
// "tirar do cardápio" é DESATIVAR (some do caixa e do app; o histórico fica).
//
// Preço: digitado em reais no CampoDinheiro e enviado em centavos inteiros.
// Mudar o preço não altera pedidos antigos (cada item guarda o preço da venda).
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { formatarCentavos, type CategoriaAdmin, type ProdutoAdmin } from '@lanchei/shared';
import { api } from '../../compartilhado/api';
import { Modal } from '../../compartilhado/ui/Modal';
import { chavesCantina, useCategorias, useProdutos } from '../consultas';
import { CampoDinheiro } from '../compartilhado/CampoDinheiro';
import { CabecalhoPagina, Carregando, cx, MensagemErro, Selo } from '../ui';

/** Limites do preço na API (catálogo): R$ 0,01 a R$ 1.000,00. */
const PRECO_MIN = 1;
const PRECO_MAX = 100_000;

/** Depois de mexer no catálogo: a lista, as abas e o cardápio do caixa. */
function atualizarCatalogo(qc: ReturnType<typeof useQueryClient>) {
  void qc.invalidateQueries({ queryKey: chavesCantina.produtos });
  void qc.invalidateQueries({ queryKey: chavesCantina.categorias });
  void qc.invalidateQueries({ queryKey: ['caixa'] });
  void qc.invalidateQueries({ queryKey: ['estoque'] });
}

export function ProdutosCantina() {
  const categorias = useCategorias();
  const produtos = useProdutos();
  const [aba, setAba] = useState<number | 'todas'>('todas');
  const [verInativos, setVerInativos] = useState(false);
  const [editando, setEditando] = useState<ProdutoAdmin | 'novo' | null>(null);
  const [gerenciar, setGerenciar] = useState(false);

  const todos = produtos.data?.itens ?? [];
  const cats = categorias.data?.itens ?? [];
  const lista = todos.filter((p) => (aba === 'todas' || p.categoria.id === aba) && (verInativos || p.ativo));
  const qtdInativos = todos.filter((p) => !p.ativo && (aba === 'todas' || p.categoria.id === aba)).length;

  return (
    <>
      <CabecalhoPagina
        titulo="Produtos"
        direita={
          <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
            <button type="button" onClick={() => setGerenciar(true)} className={`${cx.botaoSecundario} grow sm:grow-0`}>
              Categorias
            </button>
            <button
              type="button"
              onClick={() => setEditando('novo')}
              disabled={cats.filter((c) => c.ativo).length === 0}
              title={cats.length === 0 ? 'Crie uma categoria primeiro' : undefined}
              className={`${cx.botaoPrimario} grow sm:grow-0`}
            >
              Novo produto
            </button>
          </div>
        }
      />

      <div role="tablist" aria-label="Categorias" className="sem-barra -mx-4 flex gap-1.5 overflow-x-auto border-b border-borda px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {[{ id: 'todas' as const, nome: 'Todas', ativo: true }, ...cats].map((c) => {
          const ativa = aba === c.id;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={ativa}
              onClick={() => setAba(c.id)}
              className={`h-11 shrink-0 border-0 bg-transparent px-4 text-[15px] font-bold ${ativa ? 'text-texto shadow-[inset_0_-3px_0_var(--color-marca)]' : 'text-texto-3'} ${c.ativo ? '' : 'line-through'}`}
            >
              {c.nome}
            </button>
          );
        })}
      </div>

      {(produtos.isError || categorias.isError) && <MensagemErro erro={produtos.error ?? categorias.error} />}
      {(produtos.isLoading || categorias.isLoading) && <Carregando />}
      {produtos.data && cats.length === 0 && (
        <p className="m-0 text-[15px] text-texto-2">Comece criando as categorias do cardápio (por exemplo: Salgados, Bebidas, Doces) no botão "Categorias".</p>
      )}
      {produtos.data && cats.length > 0 && lista.length === 0 && <p className="m-0 py-4 text-[15px] text-texto-3">Nenhum produto aqui.</p>}

      {lista.length > 0 && (
        <>
          <div className={`${cx.cartao} hidden overflow-x-auto sm:block`}>
            <table className="w-full min-w-[640px] border-collapse text-[15px]">
              <thead>
                <tr className="text-left text-[13px] text-texto-3">
                  <th className="px-4 py-3 font-bold">Produto</th>
                  <th className="px-4 py-3 font-bold">Categoria</th>
                  <th className="px-4 py-3 text-right font-bold">Preço</th>
                  <th className="px-4 py-3 font-bold">Estoque</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {lista.map((p) => (
                  <tr key={p.id} className={`border-t border-neutro ${p.ativo ? '' : 'text-texto-3'}`}>
                    <td className="px-4 py-2.5 font-bold">
                      {p.nome} {!p.ativo && <Selo tom="neutro">Desativado</Selo>}
                    </td>
                    <td className="px-4 py-2.5 text-texto-2">{p.categoria.nome}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-bold">{formatarCentavos(p.precoCentavos)}</td>
                    <td className="px-4 py-2.5">
                      <TextoEstoque produto={p} />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button type="button" onClick={() => setEditando(p)} className={cx.botaoLinha}>
                        Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="m-0 flex list-none flex-col gap-2 p-0 sm:hidden">
            {lista.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => setEditando(p)} className={`${cx.cartao} flex w-full items-center gap-3 p-3 text-left ${p.ativo ? '' : 'text-texto-3'}`}>
                  <span className="flex min-w-0 grow flex-col gap-0.5">
                    <span className="truncate text-[15px] font-bold">{p.nome}</span>
                    <span className="text-[13px] font-semibold text-texto-3">
                      {p.categoria.nome} · <TextoEstoque produto={p} />
                    </span>
                  </span>
                  <span className="shrink-0 text-[15px] font-bold">{formatarCentavos(p.precoCentavos)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {qtdInativos > 0 && (
        <button type="button" onClick={() => setVerInativos((v) => !v)} className={`${cx.link} self-start border-0 bg-transparent p-0 text-sm`}>
          {verInativos ? 'Esconder desativados' : `Mostrar desativados (${qtdInativos})`}
        </button>
      )}

      {editando && (
        <ModalProduto
          produto={editando === 'novo' ? null : editando}
          categorias={cats}
          categoriaPadrao={aba === 'todas' ? undefined : aba}
          aoFechar={() => setEditando(null)}
        />
      )}
      {gerenciar && <ModalCategorias categorias={cats} aoFechar={() => setGerenciar(false)} />}
    </>
  );
}

function TextoEstoque({ produto: p }: { produto: ProdutoAdmin }) {
  if (p.estoqueAtual === null) return <span className="text-texto-3">Não controla</span>;
  const baixo = p.estoqueMinimo !== null && p.estoqueAtual <= p.estoqueMinimo;
  return (
    <span className={baixo ? 'font-bold text-aviso-texto' : ''}>
      {p.estoqueAtual === 0 ? 'Esgotado' : `${p.estoqueAtual} un.`}
      {p.estoqueMinimo !== null && <span className="font-normal text-texto-3"> (mín. {p.estoqueMinimo})</span>}
    </span>
  );
}

function ModalProduto({
  produto,
  categorias,
  categoriaPadrao,
  aoFechar,
}: {
  produto: ProdutoAdmin | null;
  categorias: CategoriaAdmin[];
  categoriaPadrao?: number | undefined;
  aoFechar: () => void;
}) {
  const qc = useQueryClient();
  const novo = produto === null;
  const [nome, setNome] = useState(produto?.nome ?? '');
  const [categoriaId, setCategoriaId] = useState(String(produto?.categoria.id ?? categoriaPadrao ?? categorias.find((c) => c.ativo)?.id ?? ''));
  const [preco, setPreco] = useState<number | null>(produto?.precoCentavos ?? null);
  const [controla, setControla] = useState(produto?.controlaEstoque ?? false);
  const [minimo, setMinimo] = useState(produto?.estoqueMinimo === null || produto?.estoqueMinimo === undefined ? '' : String(produto.estoqueMinimo));
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const valido = nome.trim().length > 0 && categoriaId !== '' && preco !== null;

  const enviar = async (extra: { ativo?: boolean } = {}) => {
    setEnviando(true);
    setErro(null);
    const corpo = {
      nome: nome.trim(),
      categoriaId: Number(categoriaId),
      precoCentavos: preco,
      controlaEstoque: controla,
      estoqueMinimo: controla && minimo !== '' ? Number(minimo) : null,
      ...extra,
    };
    try {
      if (novo) await api.post('/v1/admin/produtos', corpo);
      else await api.patch(`/v1/admin/produtos/${produto.id}`, corpo);
      atualizarCatalogo(qc);
      aoFechar();
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  };

  return (
    <Modal aberto aoFechar={aoFechar} rotulo={novo ? 'Novo produto' : `Editar ${produto.nome}`} className="w-[520px]">
      <form
        className="flex max-h-[calc(100vh-32px)] flex-col gap-4 overflow-y-auto p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (valido) void enviar();
        }}
      >
        <h2 className="m-0 text-xl font-extrabold">{novo ? 'Novo produto' : 'Editar produto'}</h2>
        <label className={cx.rotulo}>
          Nome
          <input autoFocus={novo} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={120} placeholder="Ex.: Coxinha" className={cx.campo} />
        </label>
        <div className="flex flex-wrap gap-3">
          <label className={`${cx.rotulo} flex-[1_1_200px]`}>
            Categoria
            <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} className={cx.campo}>
              {categorias
                .filter((c) => c.ativo || String(c.id) === categoriaId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
            </select>
          </label>
          <CampoDinheiro rotulo="Preço" inicial={produto?.precoCentavos ?? null} aoMudar={setPreco} min={PRECO_MIN} max={PRECO_MAX} className="flex-[1_1_160px]" />
        </div>
        {!novo && preco !== null && preco !== produto.precoCentavos && (
          <p className="m-0 text-[13px] font-semibold text-texto-3">O novo preço vale para as próximas vendas; as vendas antigas não mudam.</p>
        )}

        <label className="flex min-h-11 items-center gap-3 text-[15px] font-semibold">
          <input type="checkbox" checked={controla} onChange={(e) => setControla(e.target.checked)} className="size-5 accent-texto" />
          Controlar estoque (produto industrializado, que chega em caixas)
        </label>
        {controla && (
          <label className={cx.rotulo}>
            Avisar quando chegar a (estoque mínimo)
            <input inputMode="numeric" value={minimo} onChange={(e) => setMinimo(e.target.value.replace(/\D/g, '').slice(0, 5))} placeholder="Ex.: 10" className={`${cx.campo} max-w-[200px]`} />
            {novo && <span className="text-[13px] font-semibold text-texto-3">O produto começa com 0 unidades. Lance a entrada na tela de Estoque.</span>}
          </label>
        )}

        {erro !== null && <MensagemErro erro={erro} />}
        <div className="flex flex-wrap justify-between gap-2">
          {!novo ? (
            <button
              type="button"
              disabled={enviando}
              onClick={() => void enviar({ ativo: !produto.ativo })}
              className={produto.ativo ? `${cx.botaoSecundario} text-recusado` : cx.botaoSecundario}
            >
              {produto.ativo ? 'Desativar produto' : 'Reativar produto'}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={aoFechar} className={cx.botaoSecundario}>
              Cancelar
            </button>
            <button type="submit" disabled={!valido || enviando} className={cx.botaoPrimario}>
              {enviando ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function ModalCategorias({ categorias, aoFechar }: { categorias: CategoriaAdmin[]; aoFechar: () => void }) {
  const qc = useQueryClient();
  const [nova, setNova] = useState('');
  const [renomeando, setRenomeando] = useState<{ id: number; nome: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);

  const executar = async (acao: () => Promise<unknown>) => {
    setEnviando(true);
    setErro(null);
    try {
      await acao();
      atualizarCatalogo(qc);
      return true;
    } catch (e) {
      setErro(e);
      return false;
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal aberto aoFechar={aoFechar} rotulo="Categorias" className="w-[520px]">
      <div className="flex max-h-[calc(100vh-32px)] flex-col gap-4 overflow-y-auto p-6">
        <h2 className="m-0 text-xl font-extrabold">Categorias do cardápio</h2>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (nova.trim()) void executar(() => api.post('/v1/admin/categorias', { nome: nova.trim() })).then((ok) => ok && setNova(''));
          }}
        >
          <input aria-label="Nome da nova categoria" value={nova} onChange={(e) => setNova(e.target.value)} maxLength={80} placeholder="Nova categoria" className={cx.campo} />
          <button type="submit" disabled={!nova.trim() || enviando} className={cx.botaoPrimario}>
            Criar
          </button>
        </form>
        {erro !== null && <MensagemErro erro={erro} />}
        <ul className="m-0 flex list-none flex-col p-0">
          {categorias.map((c) => (
            <li key={c.id} className="flex min-h-12 flex-wrap items-center gap-2 border-t border-neutro py-1.5">
              {renomeando?.id === c.id ? (
                <form
                  className="flex grow gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const nome = renomeando.nome.trim();
                    if (nome) void executar(() => api.patch(`/v1/admin/categorias/${c.id}`, { nome })).then((ok) => ok && setRenomeando(null));
                  }}
                >
                  <input autoFocus aria-label="Novo nome" value={renomeando.nome} onChange={(e) => setRenomeando({ id: c.id, nome: e.target.value })} maxLength={80} className={cx.campo} />
                  <button type="submit" disabled={enviando} className={cx.botaoLinha}>
                    Salvar
                  </button>
                </form>
              ) : (
                <>
                  <span className={`grow text-[15px] font-bold ${c.ativo ? '' : 'text-texto-3'}`}>
                    {c.nome}{' '}
                    <span className="font-semibold text-texto-3">
                      · {c.qtdProdutosAtivos} {c.qtdProdutosAtivos === 1 ? 'produto' : 'produtos'}
                      {!c.ativo && ' · desativada'}
                    </span>
                  </span>
                  <button type="button" onClick={() => setRenomeando({ id: c.id, nome: c.nome })} className={cx.botaoLinha}>
                    Renomear
                  </button>
                  <button
                    type="button"
                    disabled={enviando}
                    onClick={() => void executar(() => api.patch(`/v1/admin/categorias/${c.id}`, { ativo: !c.ativo }))}
                    className={cx.botaoLinha}
                  >
                    {c.ativo ? 'Desativar' : 'Reativar'}
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
        <p className="m-0 text-[13px] text-texto-3">Categoria desativada some do caixa e do app dos pais junto com os produtos dela.</p>
        <button type="button" onClick={aoFechar} className={`${cx.botaoSecundario} self-end`}>
          Fechar
        </button>
      </div>
    </Modal>
  );
}

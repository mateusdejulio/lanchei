// Menus de cada área do painel (etapa6 §3). "principal" = aparece na barra
// inferior do celular (4 itens + "Mais"); o resto fica dentro do "Mais".
import type { ComponentType } from 'react';
import {
  IconeCaixaEstoque,
  IconeCartao,
  IconeCracha,
  IconeEngrenagem,
  IconeEscola,
  IconeEtiqueta,
  IconeGrade,
  IconeGrafico,
  IconeInicio,
  IconeLogo,
  IconePessoas,
  IconePredio,
  IconeRecibo,
} from '../../compartilhado/ui/Icones';

export type Area = 'cantina' | 'escola' | 'plataforma';

export interface ItemMenu {
  nome: string;
  /** Relativo à raiz da área ('' = início). */
  caminho: string;
  Icone: ComponentType<{ tamanho?: number }>;
  principal?: boolean;
}

export interface ConfigArea {
  raiz: string;
  nome: string;
  /** Classe do fundo do logo: laranja na Cantina, azul na Diretoria. */
  corLogo: string;
  /** Marca da aba ativa na barra inferior do celular. */
  corMarca: string;
  Logo: ComponentType<{ tamanho?: number; stroke?: string }>;
  itens: ItemMenu[];
}

export const AREAS: Record<Area, ConfigArea> = {
  cantina: {
    raiz: '/painel/cantina',
    nome: 'Cantina',
    corLogo: 'bg-marca',
    corMarca: 'bg-marca',
    Logo: IconeLogo,
    itens: [
      { nome: 'Início', caminho: '', Icone: IconeInicio, principal: true },
      { nome: 'Vendas', caminho: 'vendas', Icone: IconeRecibo, principal: true },
      { nome: 'Produtos', caminho: 'produtos', Icone: IconeEtiqueta },
      { nome: 'Estoque', caminho: 'estoque', Icone: IconeCaixaEstoque, principal: true },
      { nome: 'Alunos', caminho: 'alunos', Icone: IconePessoas, principal: true },
      { nome: 'Relatórios', caminho: 'relatorios', Icone: IconeGrafico },
      { nome: 'Equipe', caminho: 'equipe', Icone: IconeCracha },
      { nome: 'Configurações', caminho: 'configuracoes', Icone: IconeEngrenagem },
    ],
  },
  escola: {
    raiz: '/painel/escola',
    nome: 'Diretoria',
    corLogo: 'bg-diretoria',
    corMarca: 'bg-diretoria',
    Logo: IconeEscola,
    itens: [
      { nome: 'Início', caminho: '', Icone: IconeInicio, principal: true },
      { nome: 'Alunos', caminho: 'alunos', Icone: IconePessoas, principal: true },
      { nome: 'Turmas', caminho: 'turmas', Icone: IconeGrade, principal: true },
      { nome: 'Carteirinhas', caminho: 'carteirinhas', Icone: IconeCartao, principal: true },
      { nome: 'Equipe', caminho: 'equipe', Icone: IconeCracha },
      { nome: 'Dados da escola', caminho: 'dados', Icone: IconePredio },
    ],
  },
  plataforma: {
    raiz: '/painel/plataforma',
    nome: 'Plataforma',
    corLogo: 'bg-texto',
    corMarca: 'bg-texto',
    Logo: IconeLogo,
    itens: [{ nome: 'Escolas', caminho: '', Icone: IconePredio, principal: true }],
  },
};

export const caminhoDoItem = (area: ConfigArea, item: ItemMenu) => (item.caminho ? `${area.raiz}/${item.caminho}` : area.raiz);

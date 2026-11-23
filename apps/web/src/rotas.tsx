// Rotas do app web (caixa + painel). A API serve este app em "/" (produção);
// o app dos pais fica em "/app" (outro projeto).
import type { ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, type RouteObject } from 'react-router';
import { AREA_DO_PAPEL, type Papel } from '@lanchei/shared';
import { useSessao } from './compartilhado/sessao';
import { PaginaLogin } from './compartilhado/paginas/Login';
import { PaginaDefinirSenha, PaginaEsqueciSenha } from './compartilhado/paginas/Senha';
import { PaginaCaixa } from './caixa/paginas/Caixa';
import { PaginaEstoque } from './caixa/paginas/Estoque';
import { LayoutPainel } from './painel/layout/LayoutPainel';
import { InicioCantina } from './painel/cantina/Inicio';
import { VendasCantina } from './painel/cantina/Vendas';
import { ProdutosCantina } from './painel/cantina/Produtos';
import { EstoqueCantina } from './painel/cantina/Estoque';
import { AlunosCantina } from './painel/cantina/Alunos';
import { FichaAlunoCantina } from './painel/cantina/FichaAluno';
import { RelatoriosCantina } from './painel/cantina/Relatorios';
import { EquipePainel, PAPEIS_CANTINA, PAPEIS_DIRETORIA } from './painel/compartilhado/Equipe';
import { ConfiguracoesCantina } from './painel/cantina/Configuracoes';
import { InicioEscola } from './painel/escola/Inicio';
import { AlunosEscola } from './painel/escola/Alunos';
import { FichaAlunoEscola } from './painel/escola/FichaAluno';
import { ImportarCsv } from './painel/escola/ImportarCsv';
import { TurmasEscola } from './painel/escola/Turmas';
import { CarteirinhasEscola } from './painel/escola/Carteirinhas';
import { DadosDaEscola } from './painel/escola/DadosEscola';
import { EscolasPlataforma } from './painel/plataforma/Escolas';

/** Só deixa passar quem está logado com um dos papéis; os outros vão para a própria área. */
function Protegida({ papeis, children }: { papeis: Papel[]; children: ReactNode }) {
  const { carregando, usuario } = useSessao();
  if (carregando) {
    return (
      <div className="flex h-full items-center justify-center text-lg font-semibold text-texto-3" role="status">
        Carregando…
      </div>
    );
  }
  if (!usuario) return <Navigate to="/login" replace />;
  if (!papeis.includes(usuario.papel)) return <Navigate to={AREA_DO_PAPEL[usuario.papel]} replace />;
  return <>{children}</>;
}

function Inicio() {
  const { carregando, usuario } = useSessao();
  if (carregando) return null;
  return <Navigate to={usuario ? AREA_DO_PAPEL[usuario.papel] : '/login'} replace />;
}

/** Exportadas para os testes montarem um roteador em memória. */
export const rotas: RouteObject[] = [
  {
    element: <Outlet />,
    children: [
      { path: '/', element: <Inicio /> },
      { path: '/login', element: <PaginaLogin /> },
      // Links dos e-mails (convite da equipe e esqueci a senha).
      { path: '/esqueci-senha', element: <PaginaEsqueciSenha /> },
      { path: '/definir-senha', element: <PaginaDefinirSenha primeiroAcesso /> },
      { path: '/redefinir-senha', element: <PaginaDefinirSenha primeiroAcesso={false} /> },
      {
        path: '/caixa',
        element: (
          <Protegida papeis={['OPERADOR', 'ADMIN']}>
            <PaginaCaixa />
          </Protegida>
        ),
      },
      {
        path: '/caixa/estoque',
        element: (
          <Protegida papeis={['OPERADOR', 'ADMIN']}>
            <PaginaEstoque />
          </Protegida>
        ),
      },
      // Painel da Cantina (ADMIN). Etapa 6.
      {
        path: '/painel/cantina',
        element: (
          <Protegida papeis={['ADMIN']}>
            <LayoutPainel area="cantina" />
          </Protegida>
        ),
        children: [
          { index: true, element: <InicioCantina /> },
          { path: 'vendas', element: <VendasCantina /> },
          { path: 'produtos', element: <ProdutosCantina /> },
          { path: 'estoque', element: <EstoqueCantina /> },
          { path: 'alunos', element: <AlunosCantina /> },
          // Também é o link do e-mail "solicitação de encerramento" (abre em ?aba=acoes).
          { path: 'alunos/:id', element: <FichaAlunoCantina /> },
          { path: 'relatorios', element: <RelatoriosCantina /> },
          { path: 'equipe', element: <EquipePainel papeis={PAPEIS_CANTINA} /> },
          { path: 'configuracoes', element: <ConfiguracoesCantina /> },
          { path: '*', element: <Navigate to="/painel/cantina" replace /> },
        ],
      },
      // Painel da Diretoria (ESCOLA).
      {
        path: '/painel/escola',
        element: (
          <Protegida papeis={['ESCOLA']}>
            <LayoutPainel area="escola" />
          </Protegida>
        ),
        children: [
          { index: true, element: <InicioEscola /> },
          { path: 'alunos', element: <AlunosEscola /> },
          { path: 'alunos/:id', element: <FichaAlunoEscola /> },
          { path: 'importar', element: <ImportarCsv /> },
          { path: 'turmas', element: <TurmasEscola /> },
          { path: 'carteirinhas', element: <CarteirinhasEscola /> },
          { path: 'equipe', element: <EquipePainel papeis={PAPEIS_DIRETORIA} /> },
          { path: 'dados', element: <DadosDaEscola /> },
          { path: '*', element: <Navigate to="/painel/escola" replace /> },
        ],
      },
      // Plataforma (SUPERADMIN).
      {
        path: '/painel/plataforma',
        element: (
          <Protegida papeis={['SUPERADMIN']}>
            <LayoutPainel area="plataforma" />
          </Protegida>
        ),
        children: [
          { index: true, element: <EscolasPlataforma /> },
          { path: '*', element: <Navigate to="/painel/plataforma" replace /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];

export const roteador = createBrowserRouter(rotas);

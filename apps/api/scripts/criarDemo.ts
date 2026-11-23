// Dados de DEMONSTRAÇÃO para o desenvolvimento (nunca em produção):
//   npm run db:demo -w apps/api
//
// Cria a "Escola Demonstração" com o mesmo cardápio do mockup do caixa,
// uma atendente, a Cantina e a Diretoria, e a aluna Ana Beatriz (7º B) com
// saldo, carteirinha e PIN. No fim, imprime os logins e o conteúdo do QR
// (para gerar a carteirinha num site de QR e testar com a câmera do tablet).
// Também cria os colegas da lista do canvas do painel (Bruno, Carla, Davi,
// Elisa e Felipe), cada um com uma "pendência" diferente, para o painel da
// Diretoria ter o que mostrar.
// Rodar de novo não duplica nada: se a escola já existe, só completa os colegas que faltarem.
import { db } from '../src/infra/db.js';
import { env } from '../src/config/env.js';
import { hashSenha, sha256, tokenAleatorio } from '../src/infra/cripto.js';
import { lancarTransacao } from '../src/dominio/ledger.js';
import { movimentarEstoque } from '../src/dominio/estoque.js';
import { montarQr } from '../src/modulos/caixa/identificacao.js';

if (env.NODE_ENV === 'production') {
  console.error('db:demo é só para desenvolvimento.');
  process.exit(1);
}

const SENHA = 'demo-lanchei-123';
const SLUG = 'demo';

/**
 * Colegas da lista do canvas "Diretoria · Alunos". Idempotente (pela matrícula).
 * Situações: sem carteirinha + convite pendente; carteirinha bloqueada pelos
 * pais; convite vencido; tudo em dia; sem carteirinha e sem responsável.
 */
async function criarColegas(escolaId: number, senhaHash: string) {
  await db.transaction(async (trx) => {
    const diretoriaId = (await trx('usuarios_lanchei').where({ escola_id: escolaId, papel: 'ESCOLA' }).first<{ id: number }>('id')).id;
    const ano = new Date().getFullYear();
    const turma = async (nome: string) => {
      const t = await trx('turmas_lanchei').where({ escola_id: escolaId, nome, ano_letivo: ano }).first<{ id: number } | undefined>('id');
      return t ? t.id : (await trx('turmas_lanchei').insert({ escola_id: escolaId, nome, ano_letivo: ano }))[0]!;
    };
    const daqui = (dias: number) => new Date(Date.now() + dias * 86_400_000);
    const colegas: { nome: string; matricula: string; turma: string; carteirinha: 'ATIVA' | 'BLOQUEADA' | null; responsavel?: [string, string]; convite?: [string, number] }[] = [
      { nome: 'Bruno Henrique Alves', matricula: 'DEMO-002', turma: '7º B', carteirinha: null, responsavel: ['Lúcia Alves', 'lucia@demo.lanchei'], convite: ['roberto@demo.lanchei', 7] },
      { nome: 'Carla Mendes Rocha', matricula: 'DEMO-003', turma: '8º A', carteirinha: 'BLOQUEADA', responsavel: ['Paulo Rocha', 'paulo@demo.lanchei'] },
      { nome: 'Davi Oliveira Santos', matricula: 'DEMO-004', turma: '6º C', carteirinha: 'ATIVA', convite: ['sandra@demo.lanchei', -3] },
      { nome: 'Elisa Martins Costa', matricula: 'DEMO-005', turma: '9º A', carteirinha: 'ATIVA', responsavel: ['Rita Costa', 'rita@demo.lanchei'] },
      { nome: 'Felipe Araújo Lima', matricula: 'DEMO-006', turma: '8º A', carteirinha: null },
    ];
    for (const c of colegas) {
      if (await trx('alunos_lanchei').where({ escola_id: escolaId, matricula: c.matricula }).first()) continue;
      const [alunoId] = await trx('alunos_lanchei').insert({ escola_id: escolaId, turma_id: await turma(c.turma), nome: c.nome, matricula: c.matricula });
      await trx('regras_aluno_lanchei').insert({ aluno_id: alunoId });
      await trx('contas_lanchei').insert({ escola_id: escolaId, aluno_id: alunoId });
      if (c.carteirinha) {
        await trx('carteirinhas_lanchei').insert({
          escola_id: escolaId, aluno_id: alunoId, token_hash: sha256(tokenAleatorio(16)), emitida_por_usuario_id: diretoriaId, status: c.carteirinha,
        });
      }
      if (c.responsavel) {
        const [nome, email] = c.responsavel;
        const existente = await trx('responsaveis_lanchei').where({ email }).first<{ id: number } | undefined>('id');
        const respId = existente?.id ?? (await trx('responsaveis_lanchei').insert({ nome, email, senha_hash: senhaHash, email_verificado_em: new Date() }))[0]!;
        const [conviteId] = await trx('convites_responsavel_lanchei').insert({
          escola_id: escolaId, aluno_id: alunoId, email, codigo_hash: sha256(tokenAleatorio()), expira_em: new Date(), usado_em: new Date(),
          usado_por_responsavel_id: respId, criado_por_usuario_id: diretoriaId,
        });
        await trx('aluno_responsaveis_lanchei').insert({ aluno_id: alunoId, responsavel_id: respId, convite_id: conviteId });
      }
      if (c.convite) {
        const [email, dias] = c.convite;
        await trx('convites_responsavel_lanchei').insert({
          escola_id: escolaId, aluno_id: alunoId, email, codigo_hash: sha256(tokenAleatorio()), expira_em: daqui(dias), enviado_em: daqui(dias - 7),
          criado_por_usuario_id: diretoriaId,
        });
      }
    }
  });
}

const existente = await db('escolas_lanchei').where({ slug: SLUG }).first<{ id: number } | undefined>('id');
if (existente) {
  await criarColegas(existente.id, await hashSenha(SENHA));
  console.log(`A escola de demonstração já existe (colegas do canvas conferidos). Logins: cida@demo.lanchei, cantina@demo.lanchei, secretaria@demo.lanchei (senha ${SENHA}).`);
  console.log('Para recriar do zero: npm run db:schema -w apps/api -- --recriar && npm run db:demo -w apps/api');
  await db.destroy();
  process.exit(0);
}

const senhaHash = await hashSenha(SENHA);
const qrToken = tokenAleatorio(16);

const escolaDemo = await db.transaction(async (trx) => {
  const [escolaId] = await trx('escolas_lanchei').insert({ nome: 'Escola Demonstração', slug: SLUG });
  const usuario = async (papel: string, nome: string, email: string) =>
    (await trx('usuarios_lanchei').insert({ escola_id: escolaId, papel, nome, email, senha_hash: senhaHash }))[0]!;
  const adminId = await usuario('ADMIN', 'Carlos Cantina', 'cantina@demo.lanchei');
  await usuario('OPERADOR', 'Tia Cida', 'cida@demo.lanchei');
  const diretoriaId = await usuario('ESCOLA', 'Secretaria', 'secretaria@demo.lanchei');

  // Cardápio do mockup ("Lanchei — Tela do caixa (tablet)").
  const cardapio: Record<string, [string, number, number | null, number | null][]> = {
    // [nome, preço em centavos, estoque inicial (null = não controla), estoque mínimo]
    Salgados: [['Pão de queijo', 400, null, null], ['Coxinha', 650, null, null], ['Misto quente', 750, null, null], ['Esfiha de carne', 600, null, null]],
    Bebidas: [['Suco natural', 650, null, null], ['Água 500 ml', 300, 24, 5], ['Refrigerante lata', 550, 3, 5], ['Achocolatado', 450, 12, 4]],
    Doces: [['Chocolate', 400, 0, 5], ['Bala de goma', 150, 40, 10]],
    Frutas: [['Salada de frutas', 600, null, null], ['Banana', 200, null, null]],
  };
  for (const [categoria, produtos] of Object.entries(cardapio)) {
    const [categoriaId] = await trx('categorias_lanchei').insert({ escola_id: escolaId, nome: categoria });
    for (const [nome, preco, estoque, minimo] of produtos) {
      const [produtoId] = await trx('produtos_lanchei').insert({
        escola_id: escolaId, categoria_id: categoriaId, nome, preco_centavos: preco, controla_estoque: estoque !== null, estoque_minimo: minimo,
      });
      if (estoque) await movimentarEstoque(trx, { escolaId: escolaId!, produtoId: produtoId!, tipo: 'ENTRADA', quantidade: estoque, usuarioId: adminId });
    }
  }

  const [turmaId] = await trx('turmas_lanchei').insert({ escola_id: escolaId, nome: '7º B', ano_letivo: new Date().getFullYear() });
  const [alunoId] = await trx('alunos_lanchei').insert({
    escola_id: escolaId, turma_id: turmaId, nome: 'Ana Beatriz Souza', matricula: 'DEMO-001', pin_hash: await hashSenha('4821'),
  });
  // Todos os dias liberados (para a demonstração funcionar no fim de semana), compra sem carteirinha ligada.
  await trx('regras_aluno_lanchei').insert({ aluno_id: alunoId, dias_permitidos: 127, permite_sem_carteirinha: true, limite_diario_centavos: 3000 });
  const [contaId] = await trx('contas_lanchei').insert({ escola_id: escolaId, aluno_id: alunoId });
  await trx('carteirinhas_lanchei').insert({ escola_id: escolaId, aluno_id: alunoId, token_hash: sha256(qrToken), emitida_por_usuario_id: diretoriaId });

  // Um responsável fictício e um depósito de R$ 50,00 já aprovado (o caminho normal é o Pix).
  const [respId] = await trx('responsaveis_lanchei').insert({ nome: 'Marina Souza', email: 'marina@demo.lanchei', senha_hash: senhaHash, email_verificado_em: new Date() });
  const [conviteId] = await trx('convites_responsavel_lanchei').insert({
    escola_id: escolaId, aluno_id: alunoId, email: 'marina@demo.lanchei', codigo_hash: sha256(tokenAleatorio()), expira_em: new Date(), usado_em: new Date(),
    usado_por_responsavel_id: respId, criado_por_usuario_id: diretoriaId,
  });
  await trx('aluno_responsaveis_lanchei').insert({ aluno_id: alunoId, responsavel_id: respId, convite_id: conviteId });
  const [depositoId] = await trx('depositos_lanchei').insert({
    escola_id: escolaId, conta_id: contaId, responsavel_id: respId, valor_centavos: 5000, idempotency_key: crypto.randomUUID(), status: 'APROVADO', aprovado_em: new Date(),
  });
  await lancarTransacao(trx, { escolaId: escolaId!, contaId: contaId!, tipo: 'DEPOSITO', valorCentavos: 5000, depositoId: depositoId!, descricao: 'Depósito de demonstração' });
  return escolaId!;
});
await criarColegas(escolaDemo, senhaHash);

console.log(`
Escola de demonstração criada.
  Caixa (atendente):  cida@demo.lanchei
  Cantina (ADMIN):    cantina@demo.lanchei
  Diretoria (ESCOLA): secretaria@demo.lanchei
  App dos pais:       marina@demo.lanchei
  Senha de todos:     ${SENHA}

Aluna: Ana Beatriz Souza (7º B), saldo R$ 50,00, limite diário R$ 30,00, PIN 4821.
Colegas (painel da Diretoria): Bruno, Carla, Davi, Elisa e Felipe, cada um com uma pendência.
Conteúdo do QR da carteirinha (gere um QR com este texto para testar com a câmera):
  ${montarQr(qrToken)}
`);
await db.destroy();

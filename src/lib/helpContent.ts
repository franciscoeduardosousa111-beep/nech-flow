// Textos da página Ajuda. Ficam separados da tela para poderem ser editados sem mexer no layout.
// Descrevem só o que o sistema faz hoje. Seguro para o navegador (sem rede, sem banco).

export type HelpAudience = 'all' | 'finance' | 'team';

export interface HelpTopic {
  id: string;
  title: string;
  summary: string;
  steps: string[];
  audience: HelpAudience;
}

export interface HelpFaq {
  id: string;
  question: string;
  answer: string;
  audience: HelpAudience;
}

export const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'clientes',
    title: 'Clientes',
    summary: 'Cadastro e ficha de cada pessoa atendida pela empresa. O nome da tela pode variar conforme o tipo de negócio.',
    steps: [
      'Use o botão de novo cadastro para registrar nome, telefone/WhatsApp, e-mail, data de nascimento, CPF (opcional), observações e etiquetas.',
      'Use a busca e o filtro para achar alguém. O filtro "Arquivados" mostra quem saiu da lista principal.',
      'Abra a ficha para ver os dados e os agendamentos da pessoa.',
      'Em vez de excluir, use "Arquivar". A pessoa sai da lista, mas o histórico fica guardado.',
      'Dados de saúde são sensíveis (LGPD). Cadastre só o que for realmente necessário.',
    ],
    audience: 'all',
  },
  {
    id: 'agenda',
    title: 'Agenda',
    summary: 'Horários marcados da empresa, em visão por dia ou por semana.',
    steps: [
      'Alterne entre Dia e Semana para ver os horários.',
      'Cada agendamento tem uma situação: Agendado, Confirmado, Concluído, Faltou ou Cancelado.',
      'Atualize a situação conforme o atendimento acontece, para a agenda refletir a realidade.',
      'Os agendamentos de uma pessoa também aparecem na ficha dela, em Clientes.',
    ],
    audience: 'all',
  },
  {
    id: 'vendas',
    title: 'Vendas',
    summary: 'Funil com os contatos organizados pelo nível de interesse.',
    steps: [
      'Os contatos ficam em colunas: frios, mornos, quentes e prontos para comprar. Quem pede atendimento humano também é destacado.',
      'Use a busca para achar um contato pelo nome ou pelo produto de interesse.',
      'Abra um contato para ver os detalhes e continuar a conversa.',
    ],
    audience: 'all',
  },
  {
    id: 'mensagens',
    title: 'Mensagens',
    summary: 'Conversas que chegam pelos canais da empresa, inclusive pelo widget do site.',
    steps: [
      'As conversas iniciadas no widget do site chegam nesta tela.',
      'Abra uma conversa para ler o histórico e responder.',
    ],
    audience: 'all',
  },
  {
    id: 'atendente-ia',
    title: 'Atendente IA',
    summary: 'Onde você configura e testa o robô que atende seus clientes.',
    steps: [
      'No simulador, converse como se fosse um cliente para ver como o atendente responde antes de colocá-lo no ar.',
      'Em Negócio, Objeções e Prompt você ajusta as informações da empresa e o jeito de atender.',
      'Teste sempre depois de mudar alguma coisa.',
    ],
    audience: 'all',
  },
  {
    id: 'widget',
    title: 'Widget do site',
    summary: 'Coloca o atendente em qualquer site com um código de instalação.',
    steps: [
      'Clique em "Copiar código" na tela Canais e integrações, aba Site.',
      'No painel do seu site (WordPress, Wix, Shopify, Nuvemshop ou HTML), cole o código antes da tag </body>.',
      'Gerar um novo identificador público invalida o código anterior. Faça isso só se precisar e depois atualize o código no site.',
    ],
    audience: 'all',
  },
  {
    id: 'financeiro',
    title: 'Financeiro',
    summary: 'Receitas e despesas da empresa. Administrador e atendente consultam; só o administrador lança e altera.',
    steps: [
      'Fluxo de caixa: veja os lançamentos do mês e use as setas para trocar de mês.',
      'Cada lançamento é uma receita (verde) ou uma despesa (vermelha), com a situação Previsto, Pago ou Cancelado.',
      'O botão ✓ marca o lançamento como pago, usando a data de hoje.',
      'Transações: resumo do mês com as receitas pagas, as despesas pagas e o saldo, separados por meio de pagamento.',
      'Meta de vendas: o cartão logo abaixo dos totais mostra a meta do mês, quanto já foi recebido e quanto falta. Só o administrador define ou altera a meta, e cada mês tem a sua.',
      'Lançamento errado não se exclui: cancele e registre um novo.',
    ],
    audience: 'finance',
  },
  {
    id: 'fechamento-de-caixa',
    title: 'Fechamento de caixa',
    summary: 'Controle do dinheiro em espécie de cada caixa, do início ao fechamento.',
    steps: [
      'Antes do primeiro caixa, um administrador cadastra as contas em Ajustes > Contas. Para abrir um caixa, escolha a conta na lista e informe o saldo inicial. Deixar o saldo em branco vale R$ 0,00. Só pode haver um caixa aberto por conta.',
      'O saldo atual soma os recebimentos em dinheiro que você ligou àquele caixa e desconta as despesas em dinheiro ligadas a ele.',
      'Aporte coloca dinheiro no caixa e retirada tira. A retirada não pode ser maior que o saldo.',
      'Ao lançar um recebimento pago em dinheiro, escolha o caixa. Se o dinheiro não entrou em nenhum caixa, escolha "Não entrou em nenhum caixa".',
      'Para fechar, informe o valor contado. A tela mostra a diferença: Conferido, Falta ou Sobra.',
      'Depois de fechado, o caixa e os lançamentos ligados a ele não podem mais ser alterados.',
    ],
    audience: 'finance',
  },
  {
    id: 'estoque',
    title: 'Estoque',
    summary:
      'Produtos, entradas, saídas e saldo. Administrador e atendente consultam e lançam movimentos; só o administrador cadastra e altera produtos.',
    steps: [
      'Cadastre cada produto com o nome e a unidade (un, cx, pct, par, g ou ml). A unidade não pode ser trocada depois. O nome pode ser corrigido em Renomear.',
      'As quantidades são sempre números inteiros. Para o que se mede em quilo ou litro, use gramas (g) ou mililitros (ml).',
      'Entrada soma ao saldo e Saída tira dele. O motivo é opcional. Uma saída não pode ser maior que o saldo.',
      'O saldo de cada produto é calculado a partir do histórico de movimentos, que mostra os 100 mais recentes e pode ser filtrado por produto.',
      'Movimento lançado não se altera nem se apaga. Se errar, registre o movimento contrário.',
      'Produto não se exclui: desative para tirar da lista de lançamentos. Os movimentos antigos continuam no histórico.',
    ],
    audience: 'finance',
  },
  {
    id: 'ajustes',
    title: 'Ajustes e equipe',
    summary: 'Dados da empresa e, para administradores, a equipe, os perfis de acesso e as contas do caixa.',
    steps: [
      'Em Ajustes > Empresa ficam os dados do negócio e o horário de funcionamento.',
      'Em Ajustes > Equipe o administrador vê os membros e pode desativar ou reativar o acesso de alguém.',
      'Em Ajustes > Contas o administrador cadastra as contas usadas para abrir caixas. O nome de uma conta não muda: para trocar, desative a conta e cadastre outra. Contas desativadas não aparecem na lista de novos caixas.',
      'Administrador vê e altera tudo da empresa. Atendente atende conversas, clientes e agenda. Visualizador só consulta.',
    ],
    audience: 'team',
  },
];

export const HELP_FAQS: HelpFaq[] = [
  {
    id: 'faq-lancamento-errado',
    question: 'Lancei um valor errado. E agora?',
    answer: 'Lançamentos não são excluídos. Cancele o lançamento errado e registre um novo com os dados corretos.',
    audience: 'finance',
  },
  {
    id: 'faq-meta-vendas',
    question: 'O que conta para a meta de vendas?',
    answer:
      'Só as receitas já pagas no mês, pelo dia do pagamento. Receitas ainda previstas aparecem em separado e não entram na barra. Lançamentos cancelados e despesas nunca contam. Se um lançamento for cancelado ou corrigido, a barra se ajusta sozinha.',
    audience: 'finance',
  },
  {
    id: 'faq-estoque-saldo',
    question: 'Por que o sistema não deixa registrar a saída?',
    answer:
      'Uma saída não pode ser maior que o saldo do produto. Confira o saldo na lista de produtos e, se faltou registrar uma compra, lance primeiro a entrada. Produto desativado também não recebe movimentos: peça a um administrador para reativar.',
    audience: 'finance',
  },
  {
    id: 'faq-estoque-lancamento-errado',
    question: 'Lancei uma quantidade errada no estoque. E agora?',
    answer:
      'Movimentos não são alterados nem excluídos. Registre o movimento contrário (uma saída para desfazer uma entrada, ou uma entrada para desfazer uma saída) e depois lance a quantidade correta. Use o motivo para explicar a correção.',
    audience: 'finance',
  },
  {
    id: 'faq-caixa-fechado',
    question: 'Por que não consigo editar um lançamento de caixa fechado?',
    answer:
      'Ele faz parte de um caixa fechado e fica congelado para o fechamento continuar confiável. Para corrigir, registre um novo lançamento.',
    audience: 'finance',
  },
  {
    id: 'faq-aporte-retirada',
    question: 'Errei um aporte ou uma retirada. Posso editar?',
    answer: 'Não. Aportes e retiradas não se editam nem se excluem. Para corrigir, faça o movimento contrário.',
    audience: 'finance',
  },
  {
    id: 'faq-caixa-aberto-por-conta',
    question: 'Por que não consigo abrir outro caixa na mesma conta?',
    answer: 'Só pode haver um caixa aberto por conta. Feche o atual ou escolha outra conta da lista.',
    audience: 'finance',
  },
  {
    id: 'faq-sem-conta-caixa',
    question: 'Não aparece nenhuma conta ao abrir o caixa.',
    answer:
      'As contas são cadastradas por um administrador em Ajustes > Contas. Conta desativada não aparece na lista.',
    audience: 'finance',
  },
  {
    id: 'faq-conta-renomear',
    question: 'Posso mudar o nome de uma conta?',
    answer:
      'Não. O nome fica fixo para o histórico dos caixas continuar igual. Desative a conta e cadastre uma nova com o nome certo.',
    audience: 'team',
  },
  {
    id: 'faq-retirada-maior',
    question: 'Por que a retirada foi recusada?',
    answer: 'A retirada não pode ser maior que o saldo atual do caixa. A tela mostra o saldo para você conferir.',
    audience: 'finance',
  },
  {
    id: 'faq-cliente-sumiu',
    question: 'Um cliente sumiu da lista.',
    answer: 'Ele pode ter sido arquivado. Troque o filtro da lista de Clientes para "Arquivados".',
    audience: 'all',
  },
  {
    id: 'faq-widget-parou',
    question: 'Gerei um novo identificador do widget e o site parou de responder.',
    answer: 'Gerar um novo identificador invalida o código antigo. Copie o código novo em Canais e integrações (aba Site) e cole de novo no seu site.',
    audience: 'all',
  },
  {
    id: 'faq-sem-acesso',
    question: 'Uma tela mostra que meu perfil não tem acesso.',
    answer: 'Cada perfil enxerga só o que precisa. Peça a um administrador da empresa se precisar consultar aquela área.',
    audience: 'all',
  },
];

export function audienceAllowed(audience: HelpAudience, canSeeFinance: boolean, canSeeTeam: boolean): boolean {
  if (audience === 'finance') return canSeeFinance;
  if (audience === 'team') return canSeeTeam;
  return true;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function matchesHelpQuery(text: string, query: string): boolean {
  const q = normalize(query.trim());
  if (!q) return true;
  return normalize(text).includes(q);
}

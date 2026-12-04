/**
 * Dados de exemplo fixos por setor para a página /demonstracao.
 * Puro: sem React, sem chamadas de rede, sem storage, sem API.
 * Valores em CENTAVOS (inteiros).
 * Use "Hoje" e "Amanhã" — nada de datas reais.
 */

import {
  verticals,
  VerticalKey,
  temModulo,
  ModuloVertical,
} from '../config/verticals';

/** Cliente de exemplo: nome, resumo curto, situação. */
export type SituacaoCliente = 'Ativo' | 'Em acompanhamento' | 'Novo' | 'Inativo';

/** Cliente de exemplo: nome, resumo curto, situação. */
export interface ClienteExemplo {
  nome: string;
  resumo: string;
  situacao: SituacaoCliente;
}

/** Item de agenda de exemplo. */
export interface AgendaExemplo {
  hora: string;
  cliente: string;
  descricao: string;
  profissional: string;
}

/** Lançamento financeiro de exemplo. */
export interface LancamentoExemplo {
  tipo: 'entrada' | 'saida';
  descricao: string;
  valorCentavos: number;
}

/** Item de estoque de exemplo. */
export interface EstoqueExemplo {
  item: string;
  quantidade: number;
  minimo: number;
  unidade: string;
  /** true quando quantidade < minimo — mostrado como TEXTO "Estoque baixo". */
  baixo: boolean;
}

/** Resultado completo para um setor. */
export interface SectorSampleData {
  clientes: ClienteExemplo[];
  agenda: AgendaExemplo[] | null;
  financeiro: {
    entradas: LancamentoExemplo[];
    saidas: LancamentoExemplo[];
    estoque: EstoqueExemplo[];
    totalEntradas: number;
    totalSaidas: number;
    saldo: number;
  };
}

/** Formata centavos como moeda BRL (ex.: 123456 -> moeda formatada). */
export function formatarReais(centavos: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(centavos / 100);
}

/** Soma apenas lançamentos do tipo indicado. */
function somar(lancamentos: LancamentoExemplo[], tipo: 'entrada' | 'saida'): number {
  return lancamentos
    .filter((l) => l.tipo === tipo)
    .reduce((acc, l) => acc + l.valorCentavos, 0);
}

/** Constrói os dados de exemplo para um setor. */
function buildSampleForSector(chave: VerticalKey): SectorSampleData {
  const v = verticals[chave];
  const clienteLabel = v.rotulos.cliente;
  const agendaLabel = v.rotulos.agenda;
  const profissionalLabel = v.rotulos.profissional;
  const agendamentoLabel = v.rotulos.agendamento;

  // ---- Clientes (4 por setor, nomes únicos dentro do setor) ----
  const clientesBase = [
    { nome: 'Maria Silva', resumo: 'Primeira visita agendada', situacao: 'Novo' as SituacaoCliente },
    { nome: 'João Santos', resumo: 'Tratamento em andamento', situacao: 'Em acompanhamento' as SituacaoCliente },
    { nome: 'Ana Costa', resumo: 'Última consulta há 30 dias', situacao: 'Ativo' as SituacaoCliente },
    { nome: 'Carlos Oliveira', resumo: 'Retorno marcado para amanhã', situacao: 'Ativo' as SituacaoCliente },
  ];
  const clientes: ClienteExemplo[] = clientesBase.map((c) => ({
    ...c,
    resumo: `${c.resumo} (${clienteLabel})`,
  }));

  // ---- Agenda (3 hoje + 1 amanhã) — só se o setor tem módulo agenda ----
  const temAgenda = temModulo(v, 'agenda');
  let agenda: AgendaExemplo[] | null = null;
  if (temAgenda) {
    agenda = [
      {
        hora: '09:00',
        cliente: 'Maria Silva',
        descricao: `${agendamentoLabel} inicial`,
        profissional: `${profissionalLabel} Dr. Alves`,
      },
      {
        hora: '11:30',
        cliente: 'João Santos',
        descricao: `${agendamentoLabel} de retorno`,
        profissional: `${profissionalLabel} Dra. Beatriz`,
      },
      {
        hora: '15:00',
        cliente: 'Ana Costa',
        descricao: `${agendamentoLabel} de avaliação`,
        profissional: `${profissionalLabel} Dr. Carlos`,
      },
      {
        hora: '10:00',
        cliente: 'Carlos Oliveira',
        descricao: `${agendamentoLabel} de acompanhamento`,
        profissional: `${profissionalLabel} Dra. Daniela`,
      },
    ];
  }

  // ---- Financeiro (3 entradas, 2 saídas, 3 estoque) ----
  const entradas: LancamentoExemplo[] = [
    { tipo: 'entrada', descricao: `Receita de ${agendamentoLabel.toLowerCase()} — Maria Silva`, valorCentavos: 25000 },
    { tipo: 'entrada', descricao: `Receita de ${agendamentoLabel.toLowerCase()} — João Santos`, valorCentavos: 18000 },
    { tipo: 'entrada', descricao: 'Venda de produto — Clareamento dental', valorCentavos: 35000 },
  ];
  const saidas: LancamentoExemplo[] = [
    { tipo: 'saida', descricao: 'Compra de materiais — Resina composta', valorCentavos: 12000 },
    { tipo: 'saida', descricao: 'Pagamento de laboratório — Prótese', valorCentavos: 28000 },
  ];
  const estoque: EstoqueExemplo[] = [
    { item: 'Resina composta A2', quantidade: 12, minimo: 10, unidade: 'un', baixo: false },
    { item: 'Anestésico 2% c/ vasoconstr.', quantidade: 3, minimo: 5, unidade: 'cx', baixo: true },
    { item: 'Fio dental (caixa c/ 50)', quantidade: 8, minimo: 10, unidade: 'cx', baixo: true },
  ];

  const totalEntradas = somar(entradas, 'entrada');
  const totalSaidas = somar(saidas, 'saida');

  return {
    clientes,
    agenda,
    financeiro: {
      entradas,
      saidas,
      estoque,
      totalEntradas,
      totalSaidas,
      saldo: totalEntradas - totalSaidas,
    },
  };
}

/** Dados específicos para cada setor (sobrescrevem o padrão acima). */
const SECTOR_OVERRIDES: Partial<Record<VerticalKey, Partial<SectorSampleData>>> = {
  medicina: {
    clientes: [
      { nome: 'Roberto Lima', resumo: 'Check-up anual agendado', situacao: 'Novo' },
      { nome: 'Fernanda Rocha', resumo: 'Hipertensão controlada', situacao: 'Em acompanhamento' },
      { nome: 'Paulo Mendes', resumo: 'Retorno de exames', situacao: 'Ativo' },
      { nome: 'Juliana Alves', resumo: 'Vacinação em dia', situacao: 'Ativo' },
    ],
    agenda: [
      { hora: '08:00', cliente: 'Roberto Lima', descricao: 'Consulta de rotina', profissional: 'Médico Dr. Cardoso' },
      { hora: '10:30', cliente: 'Fernanda Rocha', descricao: 'Consulta de retorno', profissional: 'Médico Dra. Souza' },
      { hora: '14:00', cliente: 'Paulo Mendes', descricao: 'Consulta para resultados', profissional: 'Médico Dr. Oliveira' },
      { hora: '09:00', cliente: 'Juliana Alves', descricao: 'Consulta de acompanhamento', profissional: 'Médico Dra. Lima' },
    ],
    financeiro: {
      entradas: [
        { tipo: 'entrada', descricao: 'Consulta particular — Roberto Lima', valorCentavos: 30000 },
        { tipo: 'entrada', descricao: 'Consulta convênio — Fernanda Rocha', valorCentavos: 15000 },
        { tipo: 'entrada', descricao: 'Exames laboratoriais — Paulo Mendes', valorCentavos: 22000 },
      ],
      saidas: [
        { tipo: 'saida', descricao: 'Material de escritório — Receituários', valorCentavos: 8000 },
        { tipo: 'saida', descricao: 'Serviço de limpeza — Clínica', valorCentavos: 12000 },
      ],
      estoque: [
        { item: 'Gazes estéreis (cx 100)', quantidade: 15, minimo: 10, unidade: 'cx', baixo: false },
        { item: 'Luvas procedimento (cx 100)', quantidade: 4, minimo: 8, unidade: 'cx', baixo: true },
        { item: 'Álcool 70% (frasco 500ml)', quantidade: 6, minimo: 5, unidade: 'un', baixo: false },
      ],
      totalEntradas: 0,
      totalSaidas: 0,
      saldo: 0,
    },
  },
  veterinaria: {
    clientes: [
      { nome: 'Carlos (pet: Rex)', resumo: 'Vacinação anual', situacao: 'Novo' },
      { nome: 'Ana (pet: Mimi)', resumo: 'Tratamento dermatológico', situacao: 'Em acompanhamento' },
      { nome: 'Pedro (pet: Thor)', resumo: 'Castração agendada', situacao: 'Ativo' },
      { nome: 'Lucia (pet: Luna)', resumo: 'Check-up geriátrico', situacao: 'Ativo' },
    ],
    agenda: [
      { hora: '09:30', cliente: 'Carlos (pet: Rex)', descricao: 'Consulta de vacinação', profissional: 'Veterinário Dr. Mendes' },
      { hora: '11:00', cliente: 'Ana (pet: Mimi)', descricao: 'Retorno dermatologia', profissional: 'Veterinária Dra. Costa' },
      { hora: '16:00', cliente: 'Pedro (pet: Thor)', descricao: 'Pré-operatório castração', profissional: 'Veterinário Dr. Silva' },
      { hora: '10:00', cliente: 'Lucia (pet: Luna)', descricao: 'Check-up geriátrico', profissional: 'Veterinária Dra. Santos' },
    ],
    financeiro: {
      entradas: [
        { tipo: 'entrada', descricao: 'Vacina V8 — Rex', valorCentavos: 12000 },
        { tipo: 'entrada', descricao: 'Tratamento pele — Mimi', valorCentavos: 45000 },
        { tipo: 'entrada', descricao: 'Castração — Thor', valorCentavos: 35000 },
      ],
      saidas: [
        { tipo: 'saida', descricao: 'Medicamentos — Antibiótico injetável', valorCentavos: 18000 },
        { tipo: 'saida', descricao: 'Insumos cirúrgicos — Sutura', valorCentavos: 9000 },
      ],
      estoque: [
        { item: 'Vacina V10 (frasco 10 doses)', quantidade: 2, minimo: 3, unidade: 'fr', baixo: true },
        { item: 'Shampoo terapêutico (500ml)', quantidade: 8, minimo: 5, unidade: 'un', baixo: false },
        { item: 'Ração renal (saco 2kg)', quantidade: 4, minimo: 6, unidade: 'sc', baixo: true },
      ],
      totalEntradas: 0,
      totalSaidas: 0,
      saldo: 0,
    },
  },
  fisioterapia: {
    clientes: [
      { nome: 'Marcos Paulo', resumo: 'Pós-operatório joelho', situacao: 'Em acompanhamento' },
      { nome: 'Beatriz Souza', resumo: 'Dor lombar crônica', situacao: 'Ativo' },
      { nome: 'Ricardo Alves', resumo: 'Reabilitação ombro', situacao: 'Novo' },
      { nome: 'Carla Mendes', resumo: 'Fisioterapia preventiva', situacao: 'Ativo' },
    ],
    agenda: [
      { hora: '07:30', cliente: 'Marcos Paulo', descricao: 'Sessão de fortalecimento', profissional: 'Fisioterapeuta Dr. Ribeiro' },
      { hora: '10:00', cliente: 'Beatriz Souza', descricao: 'Sessão de alongamento', profissional: 'Fisioterapeuta Dra. Fernandes' },
      { hora: '14:30', cliente: 'Ricardo Alves', descricao: 'Avaliação inicial', profissional: 'Fisioterapeuta Dr. Gomes' },
      { hora: '08:00', cliente: 'Carla Mendes', descricao: 'Sessão de manutenção', profissional: 'Fisioterapeuta Dra. Lima' },
    ],
    financeiro: {
      entradas: [
        { tipo: 'entrada', descricao: 'Sessão particular — Marcos Paulo', valorCentavos: 18000 },
        { tipo: 'entrada', descricao: 'Pacote 10 sessões — Beatriz Souza', valorCentavos: 150000 },
        { tipo: 'entrada', descricao: 'Avaliação — Ricardo Alves', valorCentavos: 20000 },
      ],
      saidas: [
        { tipo: 'saida', descricao: 'Equipamento — Bola suíça', valorCentavos: 12000 },
        { tipo: 'saida', descricao: 'Material — Faixas elásticas', valorCentavos: 6000 },
      ],
      estoque: [
        { item: 'Bolas suíças (65cm)', quantidade: 5, minimo: 3, unidade: 'un', baixo: false },
        { item: 'Faixas elásticas (kit 5)', quantidade: 2, minimo: 4, unidade: 'kt', baixo: true },
        { item: 'Gel para ultrassom (1L)', quantidade: 3, minimo: 2, unidade: 'un', baixo: false },
      ],
      totalEntradas: 0,
      totalSaidas: 0,
      saldo: 0,
    },
  },
  psicologia: {
    clientes: [
      { nome: 'Adriana Costa', resumo: 'Primeira sessão agendada', situacao: 'Novo' },
      { nome: 'Felipe Rocha', resumo: 'Terapia em andamento', situacao: 'Em acompanhamento' },
      { nome: 'Gabriela Lima', resumo: 'Alta programada', situacao: 'Ativo' },
      { nome: 'Henrique Alves', resumo: 'Retorno após férias', situacao: 'Ativo' },
    ],
    agenda: [
      { hora: '18:00', cliente: 'Adriana Costa', descricao: 'Sessão inicial', profissional: 'Psicólogo Dr. Martins' },
      { hora: '19:30', cliente: 'Felipe Rocha', descricao: 'Sessão semanal', profissional: 'Psicólogo Dra. Pereira' },
      { hora: '17:00', cliente: 'Gabriela Lima', descricao: 'Sessão de encerramento', profissional: 'Psicólogo Dr. Souza' },
      { hora: '18:00', cliente: 'Henrique Alves', descricao: 'Retorno de terapia', profissional: 'Psicólogo Dra. Oliveira' },
    ],
    financeiro: {
      entradas: [
        { tipo: 'entrada', descricao: 'Sessão particular — Adriana Costa', valorCentavos: 25000 },
        { tipo: 'entrada', descricao: 'Pacote mensal — Felipe Rocha', valorCentavos: 80000 },
        { tipo: 'entrada', descricao: 'Sessão convênio — Gabriela Lima', valorCentavos: 12000 },
      ],
      saidas: [
        { tipo: 'saida', descricao: 'Material didático — Livros terapia', valorCentavos: 15000 },
        { tipo: 'saida', descricao: 'Supervisão clínica — Mensal', valorCentavos: 30000 },
      ],
      estoque: [
        { item: 'Cadernos terapêuticos', quantidade: 20, minimo: 10, unidade: 'un', baixo: false },
        { item: 'Cartas de emoções (baralho)', quantidade: 3, minimo: 5, unidade: 'un', baixo: true },
        { item: 'Timer para sessões', quantidade: 2, minimo: 1, unidade: 'un', baixo: false },
      ],
      totalEntradas: 0,
      totalSaidas: 0,
      saldo: 0,
    },
  },
  estetica: {
    clientes: [
      { nome: 'Vanessa Silva', resumo: 'Limpeza de pele agendada', situacao: 'Novo' },
      { nome: 'Juliana Santos', resumo: 'Tratamento de manchas', situacao: 'Em acompanhamento' },
      { nome: 'Amanda Costa', resumo: 'Preenchimento labial', situacao: 'Ativo' },
      { nome: 'Camila Oliveira', resumo: 'Depilação a laser', situacao: 'Ativo' },
    ],
    agenda: [
      { hora: '10:00', cliente: 'Vanessa Silva', descricao: 'Agendamento de limpeza', profissional: 'Profissional Dra. Alves' },
      { hora: '13:30', cliente: 'Juliana Santos', descricao: 'Agendamento de peeling', profissional: 'Profissional Dr. Rocha' },
      { hora: '16:00', cliente: 'Amanda Costa', descricao: 'Agendamento de preenchimento', profissional: 'Profissional Dra. Mendes' },
      { hora: '11:00', cliente: 'Camila Oliveira', descricao: 'Agendamento de laser', profissional: 'Profissional Dr. Souza' },
    ],
    financeiro: {
      entradas: [
        { tipo: 'entrada', descricao: 'Limpeza de pele — Vanessa Silva', valorCentavos: 18000 },
        { tipo: 'entrada', descricao: 'Peeling químico — Juliana Santos', valorCentavos: 35000 },
        { tipo: 'entrada', descricao: 'Preenchimento — Amanda Costa', valorCentavos: 80000 },
      ],
      saidas: [
        { tipo: 'saida', descricao: 'Insumos — Ácido hialurônico', valorCentavos: 45000 },
        { tipo: 'saida', descricao: 'Descartáveis — Agulhas e luvas', valorCentavos: 8000 },
      ],
      estoque: [
        { item: 'Ácido hialurônico 1ml', quantidade: 4, minimo: 5, unidade: 'un', baixo: true },
        { item: 'Agulhas 30G (cx 100)', quantidade: 10, minimo: 5, unidade: 'cx', baixo: false },
        { item: 'Protetor solar FPS 50 (60g)', quantidade: 6, minimo: 8, unidade: 'un', baixo: true },
      ],
      totalEntradas: 0,
      totalSaidas: 0,
      saldo: 0,
    },
  },
  restaurante: {
    clientes: [
      { nome: 'Família Silva', resumo: 'Reserva para 4 pessoas', situacao: 'Novo' },
      { nome: 'Casamento Souza', resumo: 'Evento 50 pessoas - confirmado', situacao: 'Ativo' },
      { nome: 'Empresa Tech', resumo: 'Almoço corporativo semanal', situacao: 'Em acompanhamento' },
      { nome: 'Aniversário Lima', resumo: 'Reserva salão - 20 pessoas', situacao: 'Novo' },
    ],
    agenda: [
      { hora: '12:00', cliente: 'Família Silva', descricao: 'Reserva - Almoço', profissional: 'Recurso Salão Principal' },
      { hora: '19:30', cliente: 'Casamento Souza', descricao: 'Reserva - Jantar evento', profissional: 'Recurso Salão Festas' },
      { hora: '12:00', cliente: 'Empresa Tech', descricao: 'Reserva - Almoço corporativo', profissional: 'Recurso Sala Privada' },
      { hora: '20:00', cliente: 'Aniversário Lima', descricao: 'Reserva - Jantar aniversário', profissional: 'Recurso Salão Principal' },
    ],
    financeiro: {
      entradas: [
        { tipo: 'entrada', descricao: 'Almoço — Família Silva', valorCentavos: 28000 },
        { tipo: 'entrada', descricao: 'Evento casamento — Souza', valorCentavos: 150000 },
        { tipo: 'entrada', descricao: 'Almoço corporativo — Empresa Tech', valorCentavos: 45000 },
      ],
      saidas: [
        { tipo: 'saida', descricao: 'Compras — Carnes e peixes', valorCentavos: 35000 },
        { tipo: 'saida', descricao: 'Compras — Bebidas e vinhos', valorCentavos: 22000 },
      ],
      estoque: [
        { item: 'Filé mignon (kg)', quantidade: 8, minimo: 5, unidade: 'kg', baixo: false },
        { item: 'Vinho tinto (garrafa 750ml)', quantidade: 12, minimo: 15, unidade: 'un', baixo: true },
        { item: 'Camarão limpo (kg)', quantidade: 3, minimo: 4, unidade: 'kg', baixo: true },
      ],
      totalEntradas: 0,
      totalSaidas: 0,
      saldo: 0,
    },
  },
  padaria: {
    clientes: [
      { nome: 'Dona Maria', resumo: 'Encomenda pães de queijo', situacao: 'Ativo' },
      { nome: 'Sr. João', resumo: 'Encomenda bolos aniversário', situacao: 'Novo' },
      { nome: 'Café Central', resumo: 'Fornecimento diário pães', situacao: 'Em acompanhamento' },
      { nome: 'Festa Infantil', resumo: 'Encomenda salgados 100 un', situacao: 'Novo' },
    ],
    agenda: [
      { hora: '06:00', cliente: 'Dona Maria', descricao: 'Encomenda - Pães de queijo (50 un)', profissional: 'Responsável Produção' },
      { hora: '07:00', cliente: 'Sr. João', descricao: 'Encomenda - Bolo chocolate (2 kg)', profissional: 'Responsável Confeitaria' },
      { hora: '05:30', cliente: 'Café Central', descricao: 'Encomenda - Pães franceses (100 un)', profissional: 'Responsável Entrega' },
      { hora: '08:00', cliente: 'Festa Infantil', descricao: 'Encomenda - Coxinhas (100 un)', profissional: 'Responsável Salgados' },
    ],
    financeiro: {
      entradas: [
        { tipo: 'entrada', descricao: 'Venda balcão — Pães diversos', valorCentavos: 12000 },
        { tipo: 'entrada', descricao: 'Encomenda — Bolos aniversario', valorCentavos: 85000 },
        { tipo: 'entrada', descricao: 'Fornecimento — Café Central', valorCentavos: 45000 },
      ],
      saidas: [
        { tipo: 'saida', descricao: 'Insumos — Farinha de trigo (50kg)', valorCentavos: 18000 },
        { tipo: 'saida', descricao: 'Insumos — Manteiga e ovos', valorCentavos: 22000 },
      ],
      estoque: [
        { item: 'Farinha de trigo (saco 50kg)', quantidade: 3, minimo: 5, unidade: 'sc', baixo: true },
        { item: 'Manteiga (cx 20 un)', quantidade: 6, minimo: 4, unidade: 'cx', baixo: false },
        { item: 'Ovos (caixa 30 dúzias)', quantidade: 2, minimo: 3, unidade: 'cx', baixo: true },
      ],
      totalEntradas: 0,
      totalSaidas: 0,
      saldo: 0,
    },
  },
  loja: {
    clientes: [
      { nome: 'Cliente Fidelidade', resumo: 'Compras semanais', situacao: 'Ativo' },
      { nome: 'Novo Cliente', resumo: 'Primeira compra', situacao: 'Novo' },
      { nome: 'Empresa Parceria', resumo: 'Pedidos corporativos', situacao: 'Em acompanhamento' },
      { nome: 'Cliente Ocasionais', resumo: 'Compras esporádicas', situacao: 'Ativo' },
    ],
    agenda: null, // Loja NÃO tem módulo Agenda
    financeiro: {
      entradas: [
        { tipo: 'entrada', descricao: 'Venda — Camisetas (10 un)', valorCentavos: 45000 },
        { tipo: 'entrada', descricao: 'Venda — Calças jeans (5 un)', valorCentavos: 35000 },
        { tipo: 'entrada', descricao: 'Venda — Acessórios (20 un)', valorCentavos: 18000 },
      ],
      saidas: [
        { tipo: 'saida', descricao: 'Reposição — Camisetas (fornecedor)', valorCentavos: 25000 },
        { tipo: 'saida', descricao: 'Embalagens — Sacolas e caixas', valorCentavos: 8000 },
      ],
      estoque: [
        { item: 'Camiseta básica P-M-G', quantidade: 45, minimo: 20, unidade: 'un', baixo: false },
        { item: 'Calça jeans 38-46', quantidade: 12, minimo: 15, unidade: 'un', baixo: true },
        { item: 'Boné bordado (un)', quantidade: 8, minimo: 10, unidade: 'un', baixo: true },
      ],
      totalEntradas: 0,
      totalSaidas: 0,
      saldo: 0,
    },
  },
  servicos: {
    clientes: [
      { nome: 'Condomínio Alpha', resumo: 'Manutenção preventiva mensal', situacao: 'Em acompanhamento' },
      { nome: 'Empresa Beta', resumo: 'Instalação ar condicionado', situacao: 'Novo' },
      { nome: 'Residencial Gama', resumo: 'Reparo hidráulico urgente', situacao: 'Ativo' },
      { nome: 'Indústria Delta', resumo: 'Contrato anual manutenção', situacao: 'Ativo' },
    ],
    agenda: [
      { hora: '08:00', cliente: 'Condomínio Alpha', descricao: 'Ordem de serviço - Preventiva', profissional: 'Técnico Carlos' },
      { hora: '10:30', cliente: 'Empresa Beta', descricao: 'Ordem de serviço - Instalação', profissional: 'Técnico Roberto' },
      { hora: '14:00', cliente: 'Residencial Gama', descricao: 'Ordem de serviço - Emergencial', profissional: 'Técnico Fernando' },
      { hora: '09:00', cliente: 'Indústria Delta', descricao: 'Ordem de serviço - Preventiva', profissional: 'Técnico Marcos' },
    ],
    financeiro: {
      entradas: [
        { tipo: 'entrada', descricao: 'OS Preventiva — Condomínio Alpha', valorCentavos: 80000 },
        { tipo: 'entrada', descricao: 'OS Instalação — Empresa Beta', valorCentavos: 120000 },
        { tipo: 'entrada', descricao: 'OS Emergencial — Residencial Gama', valorCentavos: 45000 },
      ],
      saidas: [
        { tipo: 'saida', descricao: 'Peças — Tubos e conexões', valorCentavos: 18000 },
        { tipo: 'saida', descricao: 'Combustível — Veículos equipe', valorCentavos: 12000 },
      ],
      estoque: [
        { item: 'Tubo PVC 100mm (barra 6m)', quantidade: 20, minimo: 10, unidade: 'un', baixo: false },
        { item: 'Conexão joelho 90° 100mm', quantidade: 8, minimo: 12, unidade: 'un', baixo: true },
        { item: 'Fita veda rosca (rolo)', quantidade: 5, minimo: 8, unidade: 'un', baixo: true },
      ],
      totalEntradas: 0,
      totalSaidas: 0,
      saldo: 0,
    },
  },
};

/** Indicadores de demonstração para o painel da empresa. */
export interface DemoIndicators {
  metrics: {
    messagesReceived: number;
    aiReplies: number;
    conversationsStarted: number;
    conversationsResolved: number;
    qualifiedLeads: number;
    humanHandovers: number;
    attendanceErrors: number;
  };
  usage: {
    requestsTotal: number;
    requestsLimit: number;
    requestsPct: number;
    totalTokens: number;
    tokensLimit: number;
    tokensPct: number;
    measuredTokens: number;
    estimatedTokens: number;
    estimatedCostUsd: number;
  };
  plan: {
    display_name: string;
    monthly_price_brl: number;
  };
  commercial: {
    subscriptionStatus: 'trial' | 'active' | 'past_due' | 'suspended' | 'cancelled';
    onboardingStatus: 'setup_pending' | 'configuring' | 'live' | 'paused';
    trialEndsAt: string | null;
  };
  paymentRecords: Array<{
    id: string;
    reference_month: string;
    amount_brl: number;
    payment_method_note: string;
    status: 'paid' | 'overdue' | 'waived' | 'pending';
  }>;
  supportRequests: never[];
}

/** Gera indicadores fictícios para demonstração. */
export function buildDemoIndicators(): DemoIndicators {
  return {
    metrics: {
      messagesReceived: 142,
      aiReplies: 118,
      conversationsStarted: 35,
      conversationsResolved: 28,
      qualifiedLeads: 12,
      humanHandovers: 5,
      attendanceErrors: 2,
    },
    usage: {
      requestsTotal: 118,
      requestsLimit: 1000,
      requestsPct: 12,
      totalTokens: 45280,
      tokensLimit: 500000,
      tokensPct: 9,
      measuredTokens: 38200,
      estimatedTokens: 7080,
      estimatedCostUsd: 0.0234,
    },
    plan: {
      display_name: 'Professional',
      monthly_price_brl: 299,
    },
    commercial: {
      subscriptionStatus: 'trial',
      onboardingStatus: 'live',
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    },
    paymentRecords: [
      {
        id: 'demo-pay-1',
        reference_month: '2025-11',
        amount_brl: 299.0,
        payment_method_note: 'PIX',
        status: 'paid',
      },
      {
        id: 'demo-pay-2',
        reference_month: '2025-12',
        amount_brl: 299.0,
        payment_method_note: 'Cartão de Crédito',
        status: 'paid',
      },
    ],
    supportRequests: [],
  };
}

/** Função principal: devolve dados de exemplo para um setor. */
export function buildSectorSample(chave: VerticalKey): SectorSampleData {
  const base = buildSampleForSector(chave);
  const override = SECTOR_OVERRIDES[chave];
  if (!override) return base;

  // Merge profundo simples (apenas 1 nível de objetos)
  const merged: SectorSampleData = {
    clientes: override.clientes ?? base.clientes,
    agenda: override.agenda ?? base.agenda,
    financeiro: {
      entradas: override.financeiro?.entradas ?? base.financeiro.entradas,
      saidas: override.financeiro?.saidas ?? base.financeiro.saidas,
      estoque: override.financeiro?.estoque ?? base.financeiro.estoque,
      totalEntradas: 0,
      totalSaidas: 0,
      saldo: 0,
    },
  };

  // Recalcula totais
  merged.financeiro.totalEntradas = somar(merged.financeiro.entradas, 'entrada');
  merged.financeiro.totalSaidas = somar(merged.financeiro.saidas, 'saida');
  merged.financeiro.saldo = merged.financeiro.totalEntradas - merged.financeiro.totalSaidas;

  return merged;
}
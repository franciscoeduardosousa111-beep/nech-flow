import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { leadToCompanyForm } from '../src/app/leadToCompany';
import { MODULOS_DISPONIVEIS, verticals, type ModuloVertical, type VerticalKey } from '../src/config/verticals';

describe('leadToCompanyForm — conversão de interessado para formulário', () => {
  // (a) lead completo
  it('lead completo: sector conhecido, módulos recomendados, nome com espaços', () => {
    const result = leadToCompanyForm({
      name: '  Ana  ',
      sector: 'odontologia',
      recommended_modules: ['agenda', 'clientes'],
    });
    expect(result.vertical).toBe('odontologia');
    // ordem de MODULOS_DISPONIVEIS: clientes, agenda, vendas, mensagens, financeiro, ia
    expect(result.modules).toEqual(['clientes', 'agenda']);
    expect(result.adminName).toBe('Ana');
  });

  // (b) setor desconhecido → 'servicos'
  it('setor desconhecido: vertical padrão "servicos"', () => {
    const result = leadToCompanyForm({
      name: 'Teste',
      sector: 'setor_inexistente',
      recommended_modules: ['clientes'],
    });
    expect(result.vertical).toBe('servicos');
  });

  // (c) módulos desconhecidos/repetidos são descartados e sem repetição
  it('módulos desconhecidos e repetidos são descartados', () => {
    const result = leadToCompanyForm({
      name: 'Teste',
      sector: 'odontologia',
      recommended_modules: ['ia', 'invalido', 'clientes', 'ia', 'mensagens', 'outro'],
    });
    // apenas módulos válidos em MODULOS_DISPONIVEIS, sem repetição, na ordem de MODULOS_DISPONIVEIS
    expect(result.modules).toEqual(['clientes', 'mensagens', 'ia']);
  });

  // (d) lista vazia, só desconhecidos, undefined ou não-lista → módulos padrão do setor
  it('lista vazia usa módulos padrão do setor', () => {
    const result = leadToCompanyForm({
      name: 'Teste',
      sector: 'odontologia',
      recommended_modules: [],
    });
    expect(result.modules).toEqual(verticals.odontologia.modulos);
  });

  it('módulos todos desconhecidos usa módulos padrão do setor', () => {
    const result = leadToCompanyForm({
      name: 'Teste',
      sector: 'medicina',
      recommended_modules: ['invalido1', 'invalido2'],
    });
    expect(result.modules).toEqual(verticals.medicina.modulos);
  });

  it('recommended_modules undefined usa módulos padrão do setor', () => {
    const result = leadToCompanyForm({
      name: 'Teste',
      sector: 'fisioterapia',
      recommended_modules: undefined,
    });
    expect(result.modules).toEqual(verticals.fisioterapia.modulos);
  });

  it('recommended_modules não-lista usa módulos padrão do setor', () => {
    const result = leadToCompanyForm({
      name: 'Teste',
      sector: 'psicologia',
      recommended_modules: 'nao-e-lista' as any,
    });
    expect(result.modules).toEqual(verticals.psicologia.modulos);
  });

  // (e) name ausente/não-texto → ''
  it('name ausente vira string vazia', () => {
    const result = leadToCompanyForm({
      sector: 'odontologia',
      recommended_modules: ['clientes'],
    });
    expect(result.adminName).toBe('');
  });

  it('name null vira string vazia', () => {
    const result = leadToCompanyForm({
      name: null,
      sector: 'odontologia',
      recommended_modules: ['clientes'],
    });
    expect(result.adminName).toBe('');
  });

  it('name número vira string vazia', () => {
    const result = leadToCompanyForm({
      name: 123,
      sector: 'odontologia',
      recommended_modules: ['clientes'],
    });
    expect(result.adminName).toBe('');
  });

  it('name objeto vazio vira string vazia', () => {
    const result = leadToCompanyForm({
      name: {},
      sector: 'odontologia',
      recommended_modules: ['clientes'],
    });
    expect(result.adminName).toBe('');
  });

  it('nome com mais de 120 caracteres é cortado em 120', () => {
    const longName = 'a'.repeat(150);
    const result = leadToCompanyForm({
      name: longName,
      sector: 'odontologia',
      recommended_modules: ['clientes'],
    });
    expect(result.adminName.length).toBe(120);
    expect(result.adminName).toBe('a'.repeat(120));
  });

  // (f) nunca lança com null, número, objeto vazio
  it('não lança erro com entradas inválidas', () => {
    expect(() => leadToCompanyForm(null as any)).not.toThrow();
    expect(() => leadToCompanyForm(123 as any)).not.toThrow();
    expect(() => leadToCompanyForm({} as any)).not.toThrow();
    expect(() => leadToCompanyForm({ name: null, sector: 123, recommended_modules: 'x' } as any)).not.toThrow();
  });
});

describe('Pureza do arquivo src/app/leadToCompany.ts', () => {
  const file = readFileSync('src/app/leadToCompany.ts', 'utf-8');

  const forbidden = [
    'fetch(',
    'localStorage',
    'sessionStorage',
    'parseFloat',
    'toFixed(',
    'VITE_',
    'setInterval',
    'console.',
    'React',
  ];

  for (const pattern of forbidden) {
    it(`não contém "${pattern}"`, () => {
      expect(file).not.toContain(pattern);
    });
  }

  it('importa apenas de ../config/verticals', () => {
    const importLines = file.split('\n').filter((line) => line.trim().startsWith('import'));
    for (const line of importLines) {
      expect(line).toContain("../config/verticals");
    }
  });
});

describe('Conferência do painel CentralAdminPanel.tsx', () => {
  const file = readFileSync('src/components/CentralAdminPanel.tsx', 'utf-8');

  it('contém leadToCompanyForm', () => {
    expect(file).toContain('leadToCompanyForm');
  });

  it('contém handleCreateCompanyFromLead', () => {
    expect(file).toContain('handleCreateCompanyFromLead');
  });

  it('contém newFromLead', () => {
    expect(file).toContain('newFromLead');
  });

  it('contém "Criar empresa"', () => {
    expect(file).toContain('Criar empresa');
  });

  it('contém "Interessado da demonstração"', () => {
    expect(file).toContain('Interessado da demonstração');
  });

  it('contém status: \'won\'', () => {
    expect(file).toContain("status: 'won'");
  });

  it('contém setSubTab(\'companies\')', () => {
    expect(file).toContain("setSubTab('companies')");
  });

  it('botão WhatsApp continua cru (bg-green-600)', () => {
    expect(file).toContain('bg-green-600');
  });

  it('contém handleUpdateDemoLeadStatus', () => {
    expect(file).toContain('handleUpdateDemoLeadStatus');
  });

  it('contém setShowCreateForm((v) => !v)', () => {
    expect(file).toContain('setShowCreateForm((v) => !v)');
  });

  it('NÃO contém console.log', () => {
    expect(file).not.toContain('console.log');
  });

  it('NÃO contém localStorage', () => {
    expect(file).not.toContain('localStorage');
  });

  it('NÃO contém sessionStorage', () => {
    expect(file).not.toContain('sessionStorage');
  });

  // Verifica que a palavra "senha"/"password" não aparece dentro de setStatusNotice ou setErrorMsg
  it('a senha provisória não vai para setStatusNotice/setErrorMsg (nem a palavra "senha" em avisos)', () => {
    const setCalls = file.match(/setStatusNotice\([^)]*\)/g) || [];
    const errorCalls = file.match(/setErrorMsg\([^)]*\)/g) || [];
    for (const call of [...setCalls, ...errorCalls]) {
      // Nenhuma variável que carregue a senha pode entrar nessas chamadas.
      expect(call.toLowerCase()).not.toContain('password');
      expect(call.toLowerCase()).not.toContain('provisionalpassword');
    }
    // Avisos de sucesso (setStatusNotice) nunca citam "senha" (como no teste da 5b).
    for (const call of setCalls) {
      expect(call.toLowerCase()).not.toContain('senha');
    }
  });

  it('bloco do useEffect que zera newFromLead aparece uma vez', () => {
    // Procura pelo useEffect que limpa newFromLead quando showCreateForm muda
    const matches = file.match(/useEffect\(\(\) => \{\s*if \(!showCreateForm\)\s*setNewFromLead\(null\);\s*\},\s*\[showCreateForm\]\)/g);
    expect(matches).toHaveLength(1);
  });
});
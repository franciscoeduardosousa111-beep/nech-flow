import { readFileSync } from 'fs';
import { resolve } from 'path';
import { describe, it, expect } from 'vitest';

const file = readFileSync(resolve(__dirname, '../src/components/CentralAdminPanel.tsx'), 'utf-8');

// Extrai o trecho do cartão "Empresas Clientes, Limites e Status"
const startMarker = 'Empresas Clientes, Limites e Status';
const endMarker = 'Individual Company Deep Inspection';
const startIdx = file.indexOf(startMarker);
const endIdx = file.indexOf(endMarker);

if (startIdx === -1 || endIdx === -1) {
  throw new Error('Marcadores não encontrados no arquivo');
}

const snippet = file.slice(startIdx, endIdx);

describe('Etapa 5a-2 — Plataforma aba Empresas: lista usa Button/Badge do tema', () => {
  // 1) Componentes do tema presentes
  it('contém <Button pelo menos 6 vezes', () => {
    const count = (snippet.match(/<Button/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(6);
  });

  it('contém <Badge', () => {
    expect(snippet).toContain('<Badge');
  });

  // 2) Handlers e condições preservados
  it('contém handleInspectCompany(company)', () => {
    expect(snippet).toContain('handleInspectCompany(company)');
  });

  it('contém onOpenCompanyWorkspace(company.id)', () => {
    expect(snippet).toContain('onOpenCompanyWorkspace(company.id)');
  });

  it('contém startEdit(company)', () => {
    expect(snippet).toContain('startEdit(company)');
  });

  it('contém handleToggleStatus(company)', () => {
    expect(snippet).toContain('handleToggleStatus(company)');
  });

  it('contém handleSaveEdit', () => {
    expect(snippet).toContain('handleSaveEdit');
  });

  it('contém setEditingCompany(null)', () => {
    expect(snippet).toContain('setEditingCompany(null)');
  });

  it('contém !overview.isDemonstrationData', () => {
    expect(snippet).toContain('!overview.isDemonstrationData');
  });

  // 3) Textos dos botões e selo
  it('contém "Detalhes"', () => {
    expect(snippet).toContain('Detalhes');
  });

  it('contém "Abrir Espaço"', () => {
    expect(snippet).toContain('Abrir Espaço');
  });

  it('contém "Editar"', () => {
    expect(snippet).toContain('Editar');
  });

  it('contém "Suspender"', () => {
    expect(snippet).toContain('Suspender');
  });

  it('contém "Ativar"', () => {
    expect(snippet).toContain('Ativar');
  });

  it('contém "Salvar"', () => {
    expect(snippet).toContain('Salvar');
  });

  it('contém "Cancelar"', () => {
    expect(snippet).toContain('Cancelar');
  });

  it('contém "Limite IA Atingido"', () => {
    expect(snippet).toContain('Limite IA Atingido');
  });

  it('contém "Consumo IA >= 80%"', () => {
    expect(snippet).toContain('Consumo IA >= 80%');
  });

  // 4) Variant dinâmico do botão Suspender/Ativar
  it('contém variant={company.status === \'active\' ? \'danger\' : \'default\'}', () => {
    expect(snippet).toContain("variant={company.status === 'active' ? 'danger' : 'default'}");
  });

  // 5) Botões crus antigos REMOVIDOS
  it('NÃO contém className dos botões crus antigos (reading)', () => {
    expect(snippet).not.toContain('className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2');
  });

  it('NÃO contém bg-indigo-600 px-3 py-2 (Abrir Espaço antigo)', () => {
    expect(snippet).not.toContain('bg-indigo-600 px-3 py-2');
  });

  // 6) Elementos que DEVEM permanecer crus (fora do escopo)
  it('ainda contém o <button do módulo (Usar padrão do setor)', () => {
    expect(snippet).toContain('Usar padrão do setor');
  });

  it('ainda contém type="checkbox" dos módulos', () => {
    expect(snippet).toContain('type="checkbox"');
  });

  // 7) No arquivo inteiro: textos que não devem ter sido tocados
  it('arquivo inteiro contém "Módulos cobrados à parte"', () => {
    expect(file).toContain('Módulos cobrados à parte');
  });

  it('arquivo inteiro contém "Total mensal de referência"', () => {
    expect(file).toContain('Total mensal de referência');
  });

  it('arquivo inteiro contém ariaLabel="Seções da Plataforma"', () => {
    expect(file).toContain('ariaLabel="Seções da Plataforma"');
  });

  // 8) No arquivo inteiro: nada de console.log, localStorage, sessionStorage
  it('arquivo inteiro NÃO contém console.log', () => {
    expect(file).not.toContain('console.log');
  });

  it('arquivo inteiro NÃO contém localStorage', () => {
    expect(file).not.toContain('localStorage');
  });

  it('arquivo inteiro NÃO contém sessionStorage', () => {
    expect(file).not.toContain('sessionStorage');
  });
});
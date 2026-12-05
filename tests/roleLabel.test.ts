import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { rotuloDoPerfil } from '../src/app/roleLabel';

describe('rotuloDoPerfil', () => {
  it('traduz os perfis conhecidos', () => {
    expect(rotuloDoPerfil('company_admin')).toBe('Administrador');
    expect(rotuloDoPerfil('company_agent')).toBe('Atendente');
    expect(rotuloDoPerfil('company_viewer')).toBe('Visualizador');
    expect(rotuloDoPerfil('superadmin_nech')).toBe('Superadministrador');
  });

  it('não mostra nada para perfil vazio ou desconhecido', () => {
    expect(rotuloDoPerfil(null)).toBeNull();
    expect(rotuloDoPerfil(undefined)).toBeNull();
    expect(rotuloDoPerfil('')).toBeNull();
    expect(rotuloDoPerfil('toString')).toBeNull();
  });

  it('o painel usa o rótulo e não o código do perfil', () => {
    const painel = fs.readFileSync(path.join(process.cwd(), 'src/components/CompanyDashboardPanel.tsx'), 'utf8');
    expect(painel).toContain('rotuloDoPerfil(companyRole)');
    expect(painel).not.toContain('Seu perfil: ${companyRole}');
  });
});

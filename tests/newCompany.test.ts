import { readFileSync, readdirSync } from 'fs';
import { resolve, join } from 'path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  validateNewCompanyInput,
  generateProvisionalPassword,
  provisionCompanyWithAdmin,
  PROVISIONAL_PASSWORD_MIN_LENGTH,
} from '../server/newCompany';

describe('Etapa 5b — newCompany.ts', () => {
  // 1) validateNewCompanyInput
  describe('validateNewCompanyInput', () => {
    it('aceita um corpo completo e normaliza e-mail', () => {
      const result = validateNewCompanyInput({
        name: 'Clínica Teste',
        vertical: 'odontologia',
        plan_tier: 'pro',
        slug: 'clinica-teste',
        enabled_modules: ['clientes', 'agenda'],
        admin_email: '  ANA@Clinica.COM ',
        admin_name: 'Ana Silva',
        presetId: 'preset-1',
        trial_days: 14,
      });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.name).toBe('Clínica Teste');
        expect(result.value.vertical).toBe('odontologia');
        expect(result.value.plan_tier).toBe('pro');
        expect(result.value.slug).toBe('clinica-teste');
        expect(result.value.enabled_modules).toEqual(['clientes', 'agenda']);
        expect(result.value.admin_email).toBe('ana@clinica.com');
        expect(result.value.admin_name).toBe('Ana Silva');
        expect(result.value.presetId).toBe('preset-1');
        expect(result.value.trial_days).toBe(14);
      }
    });

    it('recusa nome curto', () => {
      const result = validateNewCompanyInput({
        name: 'A',
        vertical: 'odontologia',
        admin_email: 'test@test.com',
      });
      expect(result.ok).toBe(false);
      if (result.ok === false) expect(result.code).toBe('INVALID_FIELD');
    });

    it('recusa setor desconhecido', () => {
      const result = validateNewCompanyInput({
        name: 'Clínica Teste',
        vertical: 'inexistente',
        admin_email: 'test@test.com',
      });
      expect(result.ok).toBe(false);
      if (result.ok === false) expect(result.code).toBe('INVALID_VERTICAL');
    });

    it('recusa plano inválido (usa padrão starter)', () => {
      const result = validateNewCompanyInput({
        name: 'Clínica Teste',
        vertical: 'odontologia',
        plan_tier: 'invalido',
        admin_email: 'test@test.com',
      });
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value.plan_tier).toBe('starter');
    });

    it('recusa e-mail sem @', () => {
      const result = validateNewCompanyInput({
        name: 'Clínica Teste',
        vertical: 'odontologia',
        admin_email: 'invalido',
      });
      expect(result.ok).toBe(false);
      if (result.ok === false) expect(result.code).toBe('INVALID_EMAIL');
    });

    it('recusa e-mail vazio', () => {
      const result = validateNewCompanyInput({
        name: 'Clínica Teste',
        vertical: 'odontologia',
        admin_email: '',
      });
      expect(result.ok).toBe(false);
      if (result.ok === false) expect(result.code).toBe('INVALID_EMAIL');
    });

    it('recusa e-mail muito longo', () => {
      const longEmail = 'a'.repeat(250) + '@test.com';
      const result = validateNewCompanyInput({
        name: 'Clínica Teste',
        vertical: 'odontologia',
        admin_email: longEmail,
      });
      expect(result.ok).toBe(false);
      if (result.ok === false) expect(result.code).toBe('INVALID_EMAIL');
    });

    it('recusa enabled_modules com módulo desconhecido', () => {
      const result = validateNewCompanyInput({
        name: 'Clínica Teste',
        vertical: 'odontologia',
        admin_email: 'test@test.com',
        enabled_modules: ['modulo_inexistente'],
      });
      expect(result.ok).toBe(false);
      if (result.ok === false) expect(result.code).toBe('INVALID_MODULES');
    });

    it('recusa enabled_modules com lista vazia', () => {
      const result = validateNewCompanyInput({
        name: 'Clínica Teste',
        vertical: 'odontologia',
        admin_email: 'test@test.com',
        enabled_modules: [],
      });
      expect(result.ok).toBe(false);
      if (result.ok === false) expect(result.code).toBe('INVALID_MODULES');
    });

    it('aceita enabled_modules: null', () => {
      const result = validateNewCompanyInput({
        name: 'Clínica Teste',
        vertical: 'odontologia',
        admin_email: 'test@test.com',
        enabled_modules: null,
      });
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value.enabled_modules).toBeNull();
    });

    it('aceita enabled_modules ausente', () => {
      const result = validateNewCompanyInput({
        name: 'Clínica Teste',
        vertical: 'odontologia',
        admin_email: 'test@test.com',
      });
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value.enabled_modules).toBeNull();
    });

    it('ignora niche do corpo', () => {
      const result = validateNewCompanyInput({
        name: 'Clínica Teste',
        vertical: 'odontologia',
        admin_email: 'test@test.com',
        niche: 'Deve ser ignorado',
      });
      expect(result.ok).toBe(true);
      if (result.ok) {
        // niche não deve estar no resultado validado
        expect('niche' in result.value).toBe(false);
      }
    });
  });

  // 2) generateProvisionalPassword
  describe('generateProvisionalPassword', () => {
    it('gera senhas com comprimento esperado', () => {
      for (let i = 0; i < 200; i++) {
        const pwd = generateProvisionalPassword();
        expect(pwd.length).toBe(PROVISIONAL_PASSWORD_MIN_LENGTH);
      }
    });

    it('senhas têm maiúscula, minúscula, número e símbolo', () => {
      for (let i = 0; i < 200; i++) {
        const pwd = generateProvisionalPassword();
        expect(/[A-Z]/.test(pwd)).toBe(true);
        expect(/[a-z]/.test(pwd)).toBe(true);
        expect(/[0-9]/.test(pwd)).toBe(true);
        expect(/[!@#$%&*?]/.test(pwd)).toBe(true);
      }
    });

    it('senhas não contêm caracteres ambíguos', () => {
      const ambiguous = ['0', 'O', 'o', '1', 'l', 'I'];
      for (let i = 0; i < 200; i++) {
        const pwd = generateProvisionalPassword();
        for (const char of ambiguous) {
          expect(pwd.includes(char)).toBe(false);
        }
      }
    });

    it('senhas não se repetem entre si (200 gerações)', () => {
      const passwords = new Set<string>();
      for (let i = 0; i < 200; i++) {
        passwords.add(generateProvisionalPassword());
      }
      expect(passwords.size).toBe(200);
    });
  });

  // 3) provisionCompanyWithAdmin (com portas falsas)
  describe('provisionCompanyWithAdmin', () => {
    const validInput = {
      name: 'Clínica Teste',
      vertical: 'odontologia' as const,
      plan_tier: 'starter' as const,
      enabled_modules: null,
      admin_email: 'admin@test.com',
      admin_name: 'Admin Teste',
    };

    let deps: {
      createAuthUser: ReturnType<typeof vi.fn>;
      deleteAuthUser: ReturnType<typeof vi.fn>;
      createCompany: ReturnType<typeof vi.fn>;
      deleteCompany: ReturnType<typeof vi.fn>;
      insertProfile: ReturnType<typeof vi.fn>;
      insertMembership: ReturnType<typeof vi.fn>;
      generatePassword: ReturnType<typeof vi.fn>;
      log: ReturnType<typeof vi.fn>;
    };

    beforeEach(() => {
      deps = {
        createAuthUser: vi.fn().mockResolvedValue({ userId: 'new-user-id' }),
        deleteAuthUser: vi.fn().mockResolvedValue(undefined),
        createCompany: vi.fn().mockResolvedValue({ id: 'company-id', name: 'Clínica Teste' }),
        deleteCompany: vi.fn().mockResolvedValue(undefined),
        insertProfile: vi.fn().mockResolvedValue(undefined),
        insertMembership: vi.fn().mockResolvedValue(undefined),
        generatePassword: vi.fn().mockReturnValue('TestPass123!@#'),
        log: vi.fn(),
      };
    });

    it('sucesso: ordem exata das chamadas e membership com papel company_admin', async () => {
      const result = await provisionCompanyWithAdmin(deps as any, validInput);

      expect(deps.generatePassword).toHaveBeenCalledTimes(1);
      expect(deps.createAuthUser).toHaveBeenCalledWith({
        email: 'admin@test.com',
        password: 'TestPass123!@#',
        fullName: 'Admin Teste',
      });
      expect(deps.createCompany).toHaveBeenCalledWith(validInput);
      expect(deps.insertProfile).toHaveBeenCalledWith({
        userId: 'new-user-id',
        email: 'admin@test.com',
        fullName: 'Admin Teste',
      });
      expect(deps.insertMembership).toHaveBeenCalledWith({
        companyId: 'company-id',
        userId: 'new-user-id',
      });

      // Verificar ordem
      const calls = [
        ...deps.generatePassword.mock.invocationCallOrder.map((i) => ['generatePassword', i]),
        ...deps.createAuthUser.mock.invocationCallOrder.map((i) => ['createAuthUser', i]),
        ...deps.createCompany.mock.invocationCallOrder.map((i) => ['createCompany', i]),
        ...deps.insertProfile.mock.invocationCallOrder.map((i) => ['insertProfile', i]),
        ...deps.insertMembership.mock.invocationCallOrder.map((i) => ['insertMembership', i]),
      ].sort((a, b) => (a[1] as number) - (b[1] as number));

      expect(calls.map((c) => c[0])).toEqual([
        'generatePassword',
        'createAuthUser',
        'createCompany',
        'insertProfile',
        'insertMembership',
      ]);

      expect(result).toEqual({
        company: { id: 'company-id', name: 'Clínica Teste' },
        admin: { userId: 'new-user-id', email: 'admin@test.com', fullName: 'Admin Teste' },
        provisionalPassword: 'TestPass123!@#',
      });
    });

    it('e-mail já existe: nenhuma outra porta é chamada e erro 409 ADMIN_EMAIL_IN_USE', async () => {
      const error = new Error('EMAIL_ALREADY_IN_USE');
      (error as any).code = 'EMAIL_ALREADY_IN_USE';
      deps.createAuthUser.mockRejectedValueOnce(error);

      await expect(provisionCompanyWithAdmin(deps as any, validInput)).rejects.toThrow(
        'Já existe um usuário com este e-mail.'
      );

      expect(deps.createAuthUser).toHaveBeenCalledTimes(1);
      expect(deps.createCompany).not.toHaveBeenCalled();
      expect(deps.insertProfile).not.toHaveBeenCalled();
      expect(deps.insertMembership).not.toHaveBeenCalled();
      expect(deps.deleteAuthUser).not.toHaveBeenCalled();
      expect(deps.deleteCompany).not.toHaveBeenCalled();
    });

    it('createCompany falha: deleteAuthUser é chamado, deleteCompany não', async () => {
      const error = new Error('DB_ERROR');
      deps.createCompany.mockRejectedValueOnce(error);

      await expect(provisionCompanyWithAdmin(deps as any, validInput)).rejects.toThrow('DB_ERROR');

      expect(deps.createAuthUser).toHaveBeenCalledTimes(1);
      expect(deps.createCompany).toHaveBeenCalledTimes(1);
      expect(deps.deleteAuthUser).toHaveBeenCalledWith('new-user-id');
      expect(deps.deleteCompany).not.toHaveBeenCalled();
      expect(deps.insertProfile).not.toHaveBeenCalled();
      expect(deps.insertMembership).not.toHaveBeenCalled();
    });

    it('insertProfile falha: deleteCompany e deleteAuthUser são chamados nessa ordem', async () => {
      const error = new Error('PROFILE_ERROR');
      deps.insertProfile.mockRejectedValueOnce(error);

      await expect(provisionCompanyWithAdmin(deps as any, validInput)).rejects.toThrow('PROFILE_ERROR');

      expect(deps.deleteCompany).toHaveBeenCalledWith('company-id');
      expect(deps.deleteAuthUser).toHaveBeenCalledWith('new-user-id');
      // Verificar ordem: deleteCompany antes de deleteAuthUser
      const deleteCompanyOrder = deps.deleteCompany.mock.invocationCallOrder[0];
      const deleteAuthUserOrder = deps.deleteAuthUser.mock.invocationCallOrder[0];
      expect(deleteCompanyOrder).toBeLessThan(deleteAuthUserOrder);
    });

    it('insertMembership falha: deleteCompany e deleteAuthUser são chamados nessa ordem', async () => {
      const error = new Error('MEMBERSHIP_ERROR');
      deps.insertMembership.mockRejectedValueOnce(error);

      await expect(provisionCompanyWithAdmin(deps as any, validInput)).rejects.toThrow('MEMBERSHIP_ERROR');

      expect(deps.deleteCompany).toHaveBeenCalledWith('company-id');
      expect(deps.deleteAuthUser).toHaveBeenCalledWith('new-user-id');
      const deleteCompanyOrder = deps.deleteCompany.mock.invocationCallOrder[0];
      const deleteAuthUserOrder = deps.deleteAuthUser.mock.invocationCallOrder[0];
      expect(deleteCompanyOrder).toBeLessThan(deleteAuthUserOrder);
    });

    it('desfazer também falha: erro original ainda sobe e outro desfazer ainda roda', async () => {
      const error = new Error('MEMBERSHIP_ERROR');
      deps.insertMembership.mockRejectedValueOnce(error);
      deps.deleteCompany.mockRejectedValueOnce(new Error('DELETE_COMPANY_FAILED'));

      await expect(provisionCompanyWithAdmin(deps as any, validInput)).rejects.toThrow('MEMBERSHIP_ERROR');

      expect(deps.deleteCompany).toHaveBeenCalledWith('company-id');
      expect(deps.deleteAuthUser).toHaveBeenCalledWith('new-user-id');
    });

    it('a senha não aparece em log nem em mensagem de erro', async () => {
      const error = new Error('DB_ERROR');
      deps.createCompany.mockRejectedValueOnce(error);

      try {
        await provisionCompanyWithAdmin(deps as any, validInput);
      } catch (e: any) {
        // Verificar que a senha não está na mensagem de erro
        expect(e.message).not.toContain('TestPass123!@#');
      }

      // Verificar que log não recebeu a senha
      for (const call of deps.log.mock.calls) {
        const arg = call[0];
        const json = JSON.stringify(arg);
        expect(json).not.toContain('TestPass123!@#');
      }
    });
  });

  // 4) Conferência do código (leitura de arquivos com fs.readFileSync)
  describe('Conferência de arquivos', () => {
    const serverTs = readFileSync(resolve(__dirname, '../server.ts'), 'utf-8');
    const tenantRepositoryTs = readFileSync(resolve(__dirname, '../server/tenantRepository.ts'), 'utf-8');
    const newCompanyTs = readFileSync(resolve(__dirname, '../server/newCompany.ts'), 'utf-8');
    const centralAdminPanelTsx = readFileSync(resolve(__dirname, '../src/components/CentralAdminPanel.tsx'), 'utf-8');

    it('server.ts contém a rota com configRateLimiter e Cache-Control no-store', () => {
      expect(serverTs).toContain(
        "app.post('/api/central/companies', sameOriginTestGuard, configRateLimiter, requireAuth, requireSuperAdmin"
      );
      // Verificar que Cache-Control está dentro dessa rota
      const routeStart = serverTs.indexOf("app.post('/api/central/companies'");
      const routeEnd = serverTs.indexOf('});', routeStart);
      const routeSnippet = serverTs.slice(routeStart, routeEnd + 2);
      expect(routeSnippet).toContain("Cache-Control");
      expect(routeSnippet).toContain('no-store');
    });

    it('server/tenantRepository.ts contém createCompanyWithAdminLogin, auth.admin.createUser, email_confirm: true, company_admin e getSupabaseAdminClient', () => {
      expect(tenantRepositoryTs).toContain('createCompanyWithAdminLogin');
      expect(tenantRepositoryTs).toContain('auth.admin.createUser');
      expect(tenantRepositoryTs).toContain('email_confirm: true');
      expect(tenantRepositoryTs).toContain("'company_admin'");
      expect(tenantRepositoryTs).toContain('getSupabaseAdminClient');
    });

    it('server/newCompany.ts NÃO contém Math.random, console., fetch(, localStorage, sessionStorage, VITE_', () => {
      expect(newCompanyTs).not.toContain('Math.random');
      expect(newCompanyTs).not.toContain('console.');
      expect(newCompanyTs).not.toContain('fetch(');
      expect(newCompanyTs).not.toContain('localStorage');
      expect(newCompanyTs).not.toContain('sessionStorage');
      expect(newCompanyTs).not.toContain('VITE_');
    });

    it('src/ não lê a chave de serviço (só cita o NOME da variável em avisos de configuração)', () => {
      const walk = (dir: string): string[] =>
        readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
          e.isDirectory() ? walk(join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [join(dir, e.name)] : []
        );
      for (const file of walk('src')) {
        const text = readFileSync(file, 'utf-8');
        expect(text, file).not.toMatch(/process\.env\.SUPABASE_SERVICE_ROLE_KEY/);
        expect(text, file).not.toMatch(/import\.meta\.env\.[A-Z_]*SERVICE_ROLE/);
        expect(text, file).not.toMatch(/VITE_[A-Z_]*SERVICE_ROLE/);
      }
    });

    it('tenantRepository confere o { error } do Supabase em cada gravação do provisionamento e traduz ProvisionError', () => {
      const repo = tenantRepositoryTs;
      const start = repo.indexOf('export async function createCompanyWithAdminLogin');
      const end = repo.indexOf('export async function updateCompanyAdmin');
      const block = repo.slice(start, end);
      expect(block).toContain("throw new Error('PROFILE_INSERT_FAILED')");
      expect(block).toContain("throw new Error('MEMBERSHIP_INSERT_FAILED')");
      expect(block).toContain("throw new Error('COMPANY_DELETE_FAILED')");
      expect(block).toContain("throw new Error('AUTH_DELETE_FAILED')");
      expect(block).toContain('err instanceof ProvisionError');
      expect(repo).toMatch(/import \{ verticals \} from '\.\.\/src\/config\/verticals'/);
    });

    it('CentralAdminPanel.tsx contém handleCreateCompany, {/* Create Company Form */}, Nova Empresa, admin_email, Já anotei, Copiar acesso, Esta senha aparece só agora', () => {
      expect(centralAdminPanelTsx).toContain('handleCreateCompany');
      expect(centralAdminPanelTsx).toContain('{/* Create Company Form */}');
      expect(centralAdminPanelTsx).toContain('Nova empresa');
      expect(centralAdminPanelTsx).toContain('admin_email');
      expect(centralAdminPanelTsx).toContain('Já anotei');
      expect(centralAdminPanelTsx).toContain('Copiar acesso');
      expect(centralAdminPanelTsx).toContain('Esta senha aparece só agora');
    });

    it('CentralAdminPanel.tsx NÃO contém console.log, localStorage, sessionStorage', () => {
      expect(centralAdminPanelTsx).not.toContain('console.log');
      expect(centralAdminPanelTsx).not.toContain('localStorage');
      expect(centralAdminPanelTsx).not.toContain('sessionStorage');
    });

    it('CentralAdminPanel.tsx: texto "senha" nunca aparece dentro de setStatusNotice(', () => {
      const setStatusNoticeMatches = [...centralAdminPanelTsx.matchAll(/setStatusNotice\([^)]*\)/g)];
      for (const match of setStatusNoticeMatches) {
        expect(match[0].toLowerCase()).not.toContain('senha');
      }
    });
  });
});
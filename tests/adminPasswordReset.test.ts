import { describe, it, expect, vi, beforeEach } from 'vitest';
import { validateResetInput } from '../server/adminPasswordReset';
import { resetCompanyAdminPassword, ResetError } from '../server/adminPasswordReset';
import { generateProvisionalPassword, ProvisionError } from '../server/newCompany';

describe('validateResetInput', () => {
  it('aceita objeto vazio', () => {
    const result = validateResetInput({});
    expect(result.ok).toBe(true);
    expect(result.ok === true && result.value).toEqual({});
  });

  it('aceita undefined', () => {
    const result = validateResetInput(undefined);
    expect(result.ok).toBe(true);
    expect(result.ok === true && result.value).toEqual({});
  });

  it('aceita null', () => {
    const result = validateResetInput(null);
    expect(result.ok).toBe(true);
    expect(result.ok === true && result.value).toEqual({});
  });

  it('aceita userId UUID válido', () => {
    const result = validateResetInput({ userId: '123e4567-e89b-12d3-a456-426614174000' });
    expect(result.ok).toBe(true);
    expect(result.ok === true && result.value).toEqual({ userId: '123e4567-e89b-12d3-a456-426614174000' });
  });

  it('recusa userId que não é texto', () => {
    const result = validateResetInput({ userId: 123 });
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.code).toBe('INVALID_USER_ID');
  });

  it('recusa userId que não é UUID', () => {
    const result = validateResetInput({ userId: 'not-a-uuid' });
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.code).toBe('INVALID_USER_ID');
  });

  it('ignora password e outros campos', () => {
    const result = validateResetInput({ userId: '123e4567-e89b-12d3-a456-426614174000', password: 'secret', extra: 'field' });
    expect(result.ok).toBe(true);
    const value = result.ok ? result.value : {};
    expect(value).toEqual({ userId: '123e4567-e89b-12d3-a456-426614174000' });
    expect('password' in value).toBe(false);
  });
});

describe('resetCompanyAdminPassword', () => {
  let deps: any;
  let listCompanyAdmins: any;
  let setUserPassword: any;
  let log: any;

  beforeEach(() => {
    listCompanyAdmins = vi.fn();
    setUserPassword = vi.fn();
    log = vi.fn();

    deps = {
      listCompanyAdmins,
      setUserPassword,
      generatePassword: vi.fn(() => 'TestPass123!@#'),
      log,
    };
  });

  it('1 admin ativo sem userId -> chama setUserPassword com o id dele e devolve a senha', async () => {
    listCompanyAdmins.mockResolvedValue([{ userId: 'admin-1', email: 'admin@test.com', fullName: 'Admin User' }]);
    setUserPassword.mockResolvedValue(undefined);

    const result = await resetCompanyAdminPassword(deps, { companyId: 'company-1' });

    expect(listCompanyAdmins).toHaveBeenCalledWith('company-1');
    expect(setUserPassword).toHaveBeenCalledWith('admin-1', 'TestPass123!@#');
    expect(result).toEqual({
      admin: { userId: 'admin-1', email: 'admin@test.com', fullName: 'Admin User' },
      provisionalPassword: 'TestPass123!@#',
    });
    expect(log).toHaveBeenCalledWith({ code: 'ADMIN_PASSWORD_RESET', companyId: 'company-1', userId: 'admin-1' });
  });

  it('nenhum admin -> erro 404 NO_COMPANY_ADMIN e setUserPassword NÃO chamado', async () => {
    listCompanyAdmins.mockResolvedValue([]);

    await expect(resetCompanyAdminPassword(deps, { companyId: 'company-1' })).rejects.toThrow(ResetError);
    await expect(resetCompanyAdminPassword(deps, { companyId: 'company-1' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'NO_COMPANY_ADMIN',
      message: 'Esta empresa não tem administrador ativo.',
    });
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it('2 admins sem userId -> 409 ADMIN_SELECTION_REQUIRED, nada chamado', async () => {
    listCompanyAdmins.mockResolvedValue([
      { userId: 'admin-1', email: 'admin1@test.com', fullName: 'Admin 1' },
      { userId: 'admin-2', email: 'admin2@test.com', fullName: 'Admin 2' },
    ]);

    await expect(resetCompanyAdminPassword(deps, { companyId: 'company-1' })).rejects.toThrow(ResetError);
    await expect(resetCompanyAdminPassword(deps, { companyId: 'company-1' })).rejects.toMatchObject({
      statusCode: 409,
      code: 'ADMIN_SELECTION_REQUIRED',
      message: 'Esta empresa tem mais de um administrador. Informe qual deles.',
    });
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it('userId informado que não está na lista -> 404 ADMIN_NOT_FOUND, nada chamado', async () => {
    listCompanyAdmins.mockResolvedValue([{ userId: 'admin-1', email: 'admin@test.com', fullName: 'Admin User' }]);

    await expect(resetCompanyAdminPassword(deps, { companyId: 'company-1', userId: 'admin-999' })).rejects.toThrow(ResetError);
    await expect(resetCompanyAdminPassword(deps, { companyId: 'company-1', userId: 'admin-999' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'ADMIN_NOT_FOUND',
      message: 'Administrador não encontrado nesta empresa.',
    });
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it('2 admins com userId válido -> só ele é alterado', async () => {
    listCompanyAdmins.mockResolvedValue([
      { userId: 'admin-1', email: 'admin1@test.com', fullName: 'Admin 1' },
      { userId: 'admin-2', email: 'admin2@test.com', fullName: 'Admin 2' },
    ]);
    setUserPassword.mockResolvedValue(undefined);

    const result = await resetCompanyAdminPassword(deps, { companyId: 'company-1', userId: 'admin-2' });

    expect(setUserPassword).toHaveBeenCalledWith('admin-2', 'TestPass123!@#');
    expect(setUserPassword).toHaveBeenCalledTimes(1);
    expect(result.admin.userId).toBe('admin-2');
  });

  it('setUserPassword falha -> erro 500 ADMIN_PASSWORD_RESET_FAILED', async () => {
    listCompanyAdmins.mockResolvedValue([{ userId: 'admin-1', email: 'admin@test.com', fullName: 'Admin User' }]);
    setUserPassword.mockRejectedValue(new Error('Supabase error'));

    await expect(resetCompanyAdminPassword(deps, { companyId: 'company-1' })).rejects.toThrow(ResetError);
    await expect(resetCompanyAdminPassword(deps, { companyId: 'company-1' })).rejects.toMatchObject({
      statusCode: 500,
      code: 'ADMIN_PASSWORD_RESET_FAILED',
      message: 'Não foi possível redefinir a senha.',
    });
    expect(log).toHaveBeenCalledWith({ code: 'ADMIN_PASSWORD_RESET_FAILED', companyId: 'company-1', userId: 'admin-1' });
  });

  it('a senha não aparece em nenhum argumento de log nem na mensagem de erro', async () => {
    const generatedPassword = 'SecretPass123!@#';
    deps.generatePassword = vi.fn(() => generatedPassword);
    listCompanyAdmins.mockResolvedValue([{ userId: 'admin-1', email: 'admin@test.com', fullName: 'Admin User' }]);
    setUserPassword.mockRejectedValue(new Error(`Failed to update password for ${generatedPassword}`));

    try {
      await resetCompanyAdminPassword(deps, { companyId: 'company-1' });
    } catch (err: any) {
      expect(err.message).not.toContain(generatedPassword);
    }

    const logCalls = log.mock.calls;
    for (const call of logCalls) {
      const arg = call[0];
      expect(JSON.stringify(arg)).not.toContain(generatedPassword);
    }

    expect(log).toHaveBeenCalledWith({ code: 'ADMIN_PASSWORD_RESET_FAILED', companyId: 'company-1', userId: 'admin-1' });
  });

  it('listCompanyAdmins é chamado com o companyId recebido', async () => {
    listCompanyAdmins.mockResolvedValue([{ userId: 'admin-1', email: 'admin@test.com', fullName: 'Admin User' }]);
    setUserPassword.mockResolvedValue(undefined);

    await resetCompanyAdminPassword(deps, { companyId: 'my-company-id' });

    expect(listCompanyAdmins).toHaveBeenCalledWith('my-company-id');
  });
});

describe('Conferência do código (fs.readFileSync)', () => {
  const fs = require('fs');
  const path = require('path');

  it('server.ts contém a nova rota reset-admin-password com middlewares corretos e no-store', () => {
    const serverPath = path.join(__dirname, '..', 'server.ts');
    const content = fs.readFileSync(serverPath, 'utf8');

    expect(content).toContain("app.post('/api/central/companies/:companyId/reset-admin-password', sameOriginTestGuard, configRateLimiter, requireAuth, requireSuperAdmin");
    expect(content).toContain("res.setHeader('Cache-Control', 'no-store')");
  });

  it('server.ts: PATCH de companyId continua ANTES da nova rota', () => {
    const serverPath = path.join(__dirname, '..', 'server.ts');
    const content = fs.readFileSync(serverPath, 'utf8');

    const patchIndex = content.indexOf("app.patch('/api/central/companies/:companyId'");
    const postIndex = content.indexOf("app.post('/api/central/companies/:companyId/reset-admin-password'");

    expect(patchIndex).toBeGreaterThan(-1);
    expect(postIndex).toBeGreaterThan(-1);
    expect(patchIndex).toBeLessThan(postIndex);
  });

  it('server.ts: logout contém buildClearRefreshCookie, success: true e auth.admin.signOut em try', () => {
    const serverPath = path.join(__dirname, '..', 'server.ts');
    const content = fs.readFileSync(serverPath, 'utf8');

    expect(content).toContain('buildClearRefreshCookie');
    expect(content).toContain('success: true');
    expect(content).toContain('auth.admin.signOut');
    expect(content).toContain('try {');
  });

  it('server/tenantRepository.ts contém resetCompanyAdminPasswordAsSuperAdmin, auth.admin.updateUserById, assertSuperAdminActor e getSupabaseAdminClient', () => {
    const repoPath = path.join(__dirname, '..', 'server', 'tenantRepository.ts');
    const content = fs.readFileSync(repoPath, 'utf8');

    expect(content).toContain('resetCompanyAdminPasswordAsSuperAdmin');
    expect(content).toContain('auth.admin.updateUserById');
    expect(content).toContain('assertSuperAdminActor');
    expect(content).toContain('getSupabaseAdminClient');
  });

  it('server/adminPasswordReset.ts NÃO contém Math.random, console., fetch(, localStorage, sessionStorage, VITE_', () => {
    const filePath = path.join(__dirname, '..', 'server', 'adminPasswordReset.ts');
    const content = fs.readFileSync(filePath, 'utf8');

    expect(content).not.toContain('Math.random');
    expect(content).not.toContain('console.');
    expect(content).not.toContain('fetch(');
    expect(content).not.toContain('localStorage');
    expect(content).not.toContain('sessionStorage');
    expect(content).not.toContain('VITE_');
  });

  it('src/ NÃO contém SUPABASE_SERVICE_ROLE_KEY nem updateUserById', () => {
    const srcPath = path.join(__dirname, '..', 'src');
    const files = fs.readdirSync(srcPath, { recursive: true });
    const tsFiles = files.filter((f: string) => f.endsWith('.ts') || f.endsWith('.tsx'));

    for (const file of tsFiles) {
      const content = fs.readFileSync(path.join(srcPath, file), 'utf8');
      expect(content, file).not.toMatch(/process\.env\.SUPABASE_SERVICE_ROLE_KEY/);
      expect(content, file).not.toMatch(/import\.meta\.env\.[A-Z_]*SERVICE_ROLE/);
      expect(content, file).not.toMatch(/VITE_[A-Z_]*SERVICE_ROLE/);
      expect(content, file).not.toContain('updateUserById');
    }
  });

  it('CentralAdminPanel.tsx contém handleResetAdminPassword, Redefinir senha, reset-admin-password, Senha redefinida, Já anotei, Copiar acesso', () => {
    const filePath = path.join(__dirname, '..', 'src', 'components', 'CentralAdminPanel.tsx');
    const content = fs.readFileSync(filePath, 'utf8');

    expect(content).toContain('handleResetAdminPassword');
    expect(content).toContain('Redefinir senha');
    expect(content).toContain('reset-admin-password');
    expect(content).toContain('Senha redefinida');
    expect(content).toContain('Já anotei');
    expect(content).toContain('Copiar acesso');
  });

  it('CentralAdminPanel.tsx NÃO contém console.log, localStorage, sessionStorage, e senha/password nunca aparece dentro de setStatusNotice(', () => {
    const filePath = path.join(__dirname, '..', 'src', 'components', 'CentralAdminPanel.tsx');
    const content = fs.readFileSync(filePath, 'utf8');

    expect(content).not.toContain('console.log');
    expect(content).not.toContain('localStorage');
    expect(content).not.toContain('sessionStorage');

    const setStatusNoticeMatches = content.match(/setStatusNotice\([^)]*\)/g) || [];
    for (const match of setStatusNoticeMatches) {
      expect(match.toLowerCase()).not.toContain('senha');
      expect(match.toLowerCase()).not.toContain('password');
    }
  });
});
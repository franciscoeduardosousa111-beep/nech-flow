// Prova o encaixe real (imports, { error } do Supabase, rollback, 409) com um Supabase falso. Sem rede.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const state: any = { calls: [], failMembership: false, emailExists: false };
function table(name: string) {
  return {
    insert: (row: any) => {
      state.calls.push(['insert', name]);
      if (name === 'company_members' && state.failMembership) return Promise.resolve({ error: { message: 'boom' } });
      if (name === 'companies') {
        return { select: () => ({ single: () => Promise.resolve({ data: { id: 'c1', name: row.name, niche: row.niche, vertical: row.vertical }, error: null }) }) };
      }
      return Promise.resolve({ error: null });
    },
    delete: () => ({ eq: (_c: string, v: string) => { state.calls.push(['delete', name, v]); return Promise.resolve({ error: null }); } }),
  };
}
vi.mock('../server/supabaseClient', () => ({
  getSupabaseStatus: () => ({ configured: true }),
  getSupabaseAdminClient: () => ({
    auth: { admin: {
      createUser: async () => state.emailExists ? { data: null, error: { code: 'email_exists', message: 'already registered' } } : { data: { user: { id: 'u1' } }, error: null },
      deleteUser: async (id: string) => { state.calls.push(['deleteUser', id]); return { error: null }; },
    } },
    from: (n: string) => table(n),
  }),
  getSupabaseUserClient: () => ({ from: (n: string) => table(n) }),
}));

import { createCompanyWithAdminLogin } from '../server/tenantRepository';

const actor: any = { userId: 'sa', email: 's@x.com', globalRole: 'superadmin_nech', memberships: [] };
const body = { name: 'Clinica Teste', vertical: 'odontologia', admin_email: 'ADMIN@teste.com', plan_tier: 'pro' };

describe('Etapa 5b — createCompanyWithAdminLogin com Supabase falso', () => {
  beforeEach(() => { state.calls = []; state.failMembership = false; state.emailExists = false; });
  it('sucesso', async () => {
    const r: any = await createCompanyWithAdminLogin(actor, 'tok', body);
    expect(r.company.id).toBe('c1');
    expect(r.admin.email).toBe('admin@teste.com');
    expect(r.provisionalPassword.length).toBe(14);
    expect(state.calls.map((c: any[]) => c[0] + ':' + c[1])).toEqual(expect.arrayContaining(['insert:companies', 'insert:platform_profiles', 'insert:company_members']));
    expect(r.company.niche).toBe('Odontologia');
    expect(r.company.vertical).toBe('odontologia');
  });
  it('falha no vínculo desfaz empresa e usuário', async () => {
    state.failMembership = true;
    await expect(createCompanyWithAdminLogin(actor, 'tok', body)).rejects.toThrow();
    expect(state.calls).toEqual(expect.arrayContaining([['delete', 'companies', 'c1'], ['deleteUser', 'u1']]));
  });
  it('e-mail em uso vira 409', async () => {
    state.emailExists = true;
    await expect(createCompanyWithAdminLogin(actor, 'tok', body)).rejects.toMatchObject({ statusCode: 409, code: 'ADMIN_EMAIL_IN_USE' });
    expect(state.calls.find((c: any[]) => c[1] === 'companies')).toBeUndefined();
  });
});

# RELATÓRIO ETAPA 5B — Nova empresa cria o login do administrador

## 1. RETOMADA — Estado do repositório antes de iniciar

| Verificação | Resultado |
|-------------|-----------|
| `git status` | working tree clean |
| `git diff --stat` | (vazio) |
| `git ls-files --others --exclude-standard` | (vazio) |
| Branch atual | main (up to date com origin/main) |

**Tabela FEITO / PARCIAL / NÃO FEITO** (baseado apenas na leitura dos arquivos antes de qualquer alteração):

| Item | Status | Evidência |
|------|--------|-----------|
| Rota `POST /api/central/companies` existe em `server.ts` | FEITO | Linha 1396: `app.post('/api/central/companies', sameOriginTestGuard, requireAuth, requireSuperAdmin...` |
| `createCompanyWithDefaultAgent` em `tenantRepository.ts` | FEITO | Linha 748: export async function createCompanyWithDefaultAgent |
| `getSupabaseAdminClient()` existe em `supabaseClient.ts` | FEITO | Exporta cliente admin com SERVICE_ROLE_KEY |
| `validateEnabledModules` em `companyModules.ts` | FEITO | Exporta validação de módulos |
| `COMPANY_VERTICALS` em `companySettings.ts` | FEITO | 10 chaves de setor |
| Formulário "Nova empresa" em `CentralAdminPanel.tsx` | FEITO | Linha 827: `{/* Create Company Form */}` |
| Testes antigos (`platformShell`, `platformCompanies`, `platformTabs`) | FEITO | Arquivos existem em `tests/` |

---

## 2. O QUE FOI FEITO — Arquivo por arquivo

### A. `server/newCompany.ts` (NOVO)
**Linhas principais:**
- **1-50**: Imports e tipos (`NewCompanyInput`, `ValidateNewCompanyInputResult`, `ProvisionDeps`, `ProvisionResult`, `ProvisionError`)
- **52-110**: `validateNewCompanyInput()` — valida todos os campos conforme spec (name 2-120, vertical obrigatório das 10 chaves, plan_tier starter/pro/enterprise, slug opcional, enabled_modules via `validateEnabledModules`, admin_email normalizado lowercase, admin_name opcional, presetId/trial_days opcionais). **niche é ignorado**.
- **112-130**: `generateProvisionalPassword()` — 14 chars com `crypto.randomBytes`, alfabeto sem ambíguos (0 O o 1 l I), garante 1 maiúscula, 1 minúscula, 1 número, 1 símbolo (`!@#$%&*?`). Exporta `PROVISIONAL_PASSWORD_MIN_LENGTH = 14`.
- **132-220**: `provisionCompanyWithAdmin(deps, input)` — orquestração por portas injetadas. Ordem fixa: (1) gerar senha, (2) `createAuthUser` (lança erro 409 `ADMIN_EMAIL_IN_USE` se e-mail existe), (3) `createCompany`, (4) `insertProfile`, (5) `insertMembership` (papel `company_admin`). **Rollback inverso** com `try/catch` individual em cada desfazer (`deleteCompany` → `deleteAuthUser`), log só de IDs/códigos, **senha nunca vai para log/erro/console**. Retorno: `{ company, admin: {userId, email, fullName}, provisionalPassword }`.

### B. `server/tenantRepository.ts` (ACRÉSCIMOS)
**Imports adicionados (linhas 102-109):**
```typescript
import {
  COMPANY_VERTICALS,
  type CompanyVerticalKey,
} from './companySettings';
import {
  validateNewCompanyInput,
  generateProvisionalPassword,
  provisionCompanyWithAdmin,
  type NewCompanyInput,
} from './newCompany';
```

**`createCompanyWithDefaultAgent` estendido (linha ~748):**
- Input agora aceita `vertical?: CompanyVerticalKey` e `enabled_modules?: CompanyModuleKey[] | null` (opcionais).
- Quando vêm, gravam `vertical` e `enabled_modules` no insert de `companies`.
- Comportamento antigo preservado (quando não vêm, não grava essas colunas).

**Nova função `createCompanyWithAdminLogin` (linha ~820):**
- `assertSuperAdminActor(actor)` + `validateNewCompanyInput(rawBody)` → lança `TenantAccessError(400,...)` se inválido.
- Monta `deps` reais usando `getSupabaseAdminClient()`:
  - `createAuthUser` → `auth.admin.createUser({email, password, email_confirm: true, user_metadata: {full_name}})` — traduz erro de e-mail existente para `EMAIL_ALREADY_IN_USE`.
  - `deleteAuthUser` → `auth.admin.deleteUser(userId)`.
  - `createCompany` → chama `createCompanyWithDefaultAgent(actor, accessToken, {...})` com `niche = verticals[vertical].nome`, `vertical` e `enabled_modules`.
  - `deleteCompany` → apaga `agent_configs` (company_id) e depois `companies` (id). **Nota: migration 001 tem `ON DELETE CASCADE` em `agent_configs.company_id`, então bastaria apagar `companies`; mantive os dois deletes por segurança.**
  - `insertProfile` → `platform_profiles.insert({id: userId, email, full_name, global_role: 'standard_user', is_active: true})`.
  - `insertMembership` → `company_members.insert({company_id, user_id, role: 'company_admin', is_active: true})`.
- Chama `provisionCompanyWithAdmin(deps, input)` e devolve resultado.

### C. `server.ts` (ROTA ATUALIZADA)
**Import adicionado (linha ~40):** `createCompanyWithAdminLogin` no import do `tenantRepository`.

**Rota `POST /api/central/companies` (linha ~1396):**
```typescript
app.post('/api/central/companies', sameOriginTestGuard, configRateLimiter, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const result = await createCompanyWithAdminLogin(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.body || {}
    );
    res.setHeader('Cache-Control', 'no-store');
    return res.status(201).json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao criar empresa.');
  }
});
```
- Adicionado `configRateLimiter` (15/min) na cadeia de middlewares.
- `res.setHeader('Cache-Control', 'no-store')` antes da resposta.
- Resposta de sucesso: `201 { company, admin: {userId, email, fullName}, provisionalPassword }`.
- Erros continuam via `handleTenantRouteError`.
- **Não registra `req.body` nem resposta em log.**

### D. `src/components/CentralAdminPanel.tsx` (FORMULÁRIO + CARD)
**Novos states (linhas ~288-298):**
```typescript
const [newVertical, setNewVertical] = useState<ModuloVertical>('odontologia');
const [newEnabledModules, setNewEnabledModules] = useState<ModuloVertical[]>(verticals.odontologia.modulos);
const [newAdminEmail, setNewAdminEmail] = useState('');
const [newAdminName, setNewAdminName] = useState('');
const [createdAdminAccess, setCreatedAdminAccess] = useState<{ companyName: string; email: string; password: string } | null>(null);
```

**`useEffect` limpeza ao trocar aba (linha ~444):**
```typescript
useEffect(() => {
  setCreatedAdminAccess(null);
}, [subTab]);
```

**`handleCreateCompany` atualizado (linha ~495):**
- Valida `newEnabledModules.length > 0` (bloqueia envio se vazio).
- Calcula `enabled_modules`: `null` se igual ao padrão do setor (`verticals[newVertical].modulos`), senão a lista marcada.
- Body enviado: `{ name, vertical: newVertical, plan_tier: newPlan, enabled_modules, admin_email: newAdminEmail, admin_name: newAdminName || undefined, slug: newSlug || undefined, presetId: newPresetId }`.
- No sucesso: limpa campos, **não usa `setStatusNotice` para a senha**, guarda em `createdAdminAccess`, fecha formulário, chama `loadOverview()`.

**Formulário reescrito com componentes do tema (Input, Select, Button) (linha ~850):**
- Campos na ordem: Nome (Input required), Setor (Select com 10 opções de `verticalList`, valor inicial `odontologia`, ao trocar reseta módulos para padrão do novo setor), Plano (Select Starter/Pro/Enterprise), Módulos ligados (6 checkboxes com `ROTULOS_DOS_MODULOS`, botão "Usar padrão do setor" (Button variant="ghost" size="sm"), aviso "Deixe ao menos um módulo ligado." e bloqueio de envio se vazio), E-mail do administrador (Input type="email" required, hint "Este e-mail será o login do cliente."), Nome do administrador (Input opcional), Slug (Input opcional), Modelo base do atendente (Select de `NICHE_PRESETS`).
- Botões: "Cadastrar" (Button type="submit" variant="primary" isLoading={isSaving} disabled={modules vazios}), "Cancelar" (Button variant="default").
- Layout: `grid grid-cols-1 md:grid-cols-2 gap-4`, responsivo.

**Card "Empresa criada" (linha ~1020):**
- Mostrado quando `createdAdminAccess` existe, dentro do bloco da aba.
- `Badge tone="success"` "Empresa criada".
- Nome da empresa, e-mail, **senha provisória em fonte monoespaçada**.
- Botão "Copiar acesso" (Button variant="default" size="sm") → `navigator.clipboard.writeText` com e-mail e senha → `setStatusNotice('Acesso copiado para a área de transferência.')`.
- Botão "Já anotei" (Button variant="primary" size="sm") → `setCreatedAdminAccess(null)`.
- Texto fixo: "Esta senha aparece só agora. Envie ao cliente por um canal seguro. Ela é a senha provisória do administrador."
- **Senha só em estado React**: nunca em localStorage/sessionStorage, nunca em console, nunca em title/aria-label/URL, limpa ao clicar "Já anotei" e ao trocar de aba (`subTab`).

**Preservado:** `showCreateForm`, `isSaving`, `setErrorMsg`, `loadOverview`, botão "Nova Empresa" do cabeçalho (5a-1), lista de empresas, demais abas, formulário de EDIÇÃO de empresa inalterado.

---

### Testes
**`tests/newCompany.test.ts` (NOVO)**
- `validateNewCompanyInput`: corpo completo ok + normalização e-mail; recusas: nome curto, setor desconhecido, plano inválido, e-mail sem @/vazio/longo, enabled_modules módulo desconhecido/lista vazia; aceita null/ausente; niche ignorado.
- `generateProvisionalPassword`: 200 senhas têm comprimento 14, têm maiúscula/minúscula/número/símbolo, sem ambíguos, não se repetem.
- `provisionCompanyWithAdmin` (dublês): (a) sucesso ordem exata + membership company_admin + senha no retorno; (b) e-mail existe → 409 ADMIN_EMAIL_IN_USE, nenhuma outra porta; (c) createCompany falha → deleteAuthUser sim, deleteCompany não; (d) insertProfile falha → deleteCompany + deleteAuthUser nessa ordem; (e) insertMembership falha → idem (d); (f) desfazer falha → erro original sobe + outro desfazer roda; (g) senha não aparece em log nem em mensagem de erro.
- **Conferência de código (fs.readFileSync)**: server.ts tem rota com configRateLimiter e Cache-Control no-store; tenantRepository.ts tem createCompanyWithAdminLogin, auth.admin.createUser, email_confirm: true, 'company_admin', getSupabaseAdminClient; newCompany.ts sem Math.random/console./fetch/localStorage/sessionStorage/VITE_; src/ sem SUPABASE_SERVICE_ROLE_KEY; CentralAdminPanel.tsx tem handleCreateCompany, {/* Create Company Form */}, Nova Empresa, admin_email, Já anotei, Copiar acesso, "Esta senha aparece só agora", sem console.log/localStorage/sessionStorage, "senha" nunca em setStatusNotice.

**`package.json`**: adicionada linha `"test:new-company": "vitest run tests/newCompany.test.ts"`.

---

## 3. NÃO VERIFICADO
- Não rodei `npm run lint`, `npm run build`, `npm run test:*` — conforme regra, quem roda é a Emylle.
- Não testei integração real com Supabase (criação de usuário, empresa, perfil, membership).
- Não verifiquei se a senha provisória funciona no login real do cliente.
- Não verifiquei se o RLS permite o superadmin inserir em `platform_profiles` e `company_members` via cliente admin (conforme spec, a function `has_company_role` devolve true para superadmin, mas a criação do usuário de auth **só** funciona com `auth.admin.createUser`).

---

## 4. ARQUIVOS ALTERADOS / CRIADOS

| Arquivo | Tipo | Descrição |
|---------|------|-----------|
| `server/newCompany.ts` | **CRIADO** | Validação, geração de senha, orquestração de provisionamento (sem rede, testável) |
| `server/tenantRepository.ts` | **ALTERADO** | Imports + extensão de `createCompanyWithDefaultAgent` + nova `createCompanyWithAdminLogin` |
| `server.ts` | **ALTERADO** | Import + rota POST /api/central/companies com configRateLimiter e Cache-Control |
| `src/components/CentralAdminPanel.tsx` | **ALTERADO** | Novos states, useEffect limpeza, handleCreateCompany atualizado, formulário com tema (Input/Select/Button), card "Empresa criada" |
| `tests/newCompany.test.ts` | **CRIADO** | Testes unitários completos + conferência de arquivos |
| `package.json` | **ALTERADO** | Adicionado script `test:new-company` |

---

## 5. DÚVIDAS OU DESVIOS

1. **Troca de senha do cliente (Ponto 8 do enunciado)**: Não implementei "esqueci minha senha" nem "redefinir senha" — fica para a Etapa 5c. A senha provisória vira a senha definitiva até existir essa funcionalidade.

2. **`agent_configs` ON DELETE CASCADE**: **SIM, tem.** Em `supabase/migrations/001_initial_multitenant_schema.sql`, linha 80-81:
   ```sql
   company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
   ```
   Portanto, apagar a linha em `companies` já remove as linhas em `agent_configs` automaticamente. No código, mantive os dois deletes (`agent_configs` depois `companies`) por redundância segura; não há prejuízo.

3. **`niche` não vem mais do formulário**: O servidor usa `verticals[vertical].nome` (ex: "Odontologia") como `niche` ao criar a empresa. O campo "Nicho / Segmento" (texto livre) foi substituído pelo Select "Setor" com as 10 verticais fixas.

4. **Módulos padrão do setor**: No front, ao trocar o Setor, os checkboxes voltam ao padrão do novo setor (`verticals[novoSetor].modulos`). No envio, se a seleção for igual ao padrão, manda `enabled_modules: null`; senão manda a lista marcada.

5. **Superadmin NÃO vira admin da empresa**: O `company_members` é criado com o `userId` do **novo usuário** (admin da empresa cliente), não do superadmin que está criando. O vínculo do superadmin não é criado.

6. **Senha provisória**: Gerada com `crypto.randomBytes` (nunca `Math.random`), 14 chars, alfabeto sem ambíguos, garante 1 de cada tipo. **Nunca** vai para log, erro, console, localStorage, sessionStorage, URL, title, aria-label, setStatusNotice. Só no retorno de sucesso e no estado React do card "Empresa criada".

---

## 6. COMANDOS PARA A EMYLLE RODAR

```bash
npm run lint
npm run test:new-company
npm run test:platform-companies
npm run test:platform-tabs
npm run test:platform-shell
npm run test:module-prices
npm run test:modules-guard
npm run test:access
npm run test:ui-base
npm run build
```

> **IMPORTANTE**: Rode **todos** os comandos acima e **não faça commit** antes de mandar o relatório e a saída dos comandos para a revisora conferir (esta etapa mexe em autenticação). Após aprovação, o git será:
> ```bash
> git add package.json server.ts server/newCompany.ts server/tenantRepository.ts src/components/CentralAdminPanel.tsx tests/newCompany.test.ts RELATORIO_ETAPA_5B.md
> git commit -m "Etapa 5b: nova empresa cria o login do administrador"
> git push
> ```
> (Você NÃO executa estes comandos de git; apenas lista no relatório.)
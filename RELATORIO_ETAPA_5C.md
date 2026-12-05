# Relatório Etapa 5c — Plataforma: "Redefinir senha" do administrador da empresa (e logout que revoga a sessão)

## 1. RETOMADA — Estado do repositório antes de iniciar

```bash
git status
# On branch main
# Your branch is up to date with 'origin/main'.
# nothing to commit, working tree clean

git diff --stat
# (sem saída — working tree clean)

git ls-files --others --exclude-standard
# (sem saída — sem arquivos untracked)
```

**Conclusão**: Repositório limpo, nenhuma alteração pendente. Todas as etapas anteriores (0 a 5b-1) já aplicadas e commitadas.

---

## 2. Tabela FEITO / PARCIAL / NÃO FEITO

| Item | Status | Evidência |
|------|--------|-----------|
| **A. server/adminPasswordReset.ts** (novo) | ✅ FEITO | Arquivo criado com `validateResetInput`, `resetCompanyAdminPassword`, `ResetError`, reaproveitando `generateProvisionalPassword` |
| **B. server/tenantRepository.ts** — `resetCompanyAdminPasswordAsSuperAdmin` | ✅ FEITO | Função adicionada após `updateCompanyAdmin` (linha ~1040), segue padrão de `createCompanyWithAdminLogin` |
| **C. server.ts** — import da nova função | ✅ FEITO | Adicionado `resetCompanyAdminPasswordAsSuperAdmin` no import de `tenantRepository` |
| **C. server.ts** — rota `POST /api/central/companies/:companyId/reset-admin-password` | ✅ FEITO | Adicionada após `PATCH /api/central/companies/:companyId`, com middlewares `sameOriginTestGuard, configRateLimiter, requireAuth, requireSuperAdmin` e `no-store` |
| **C. server.ts** — logout com revogação (best effort) | ✅ FEITO | Acrescentado `extractBearerToken` + `try/catch` com `getSupabaseAdminClient().auth.admin.signOut(token)` antes da resposta |
| **D. CentralAdminPanel.tsx** — estado `resettingPasswordFor` | ✅ FEITO | Adicionado no topo do componente |
| **D. CentralAdminPanel.tsx** — estado `createdAdminAccess` estendido com `kind?: 'created' \| 'reset'` | ✅ FEITO | Tipo atualizado, padrão `'created'` mantém compatibilidade com 5b |
| **D. CentralAdminPanel.tsx** — cartão "Empresa criada" / "Senha redefinida" | ✅ FEITO | Badge e texto condicionais ao `kind`; aviso específico para reset |
| **D. CentralAdminPanel.tsx** — `handleResetAdminPassword` | ✅ FEITO | Função comum (não-hook), segue estilo de `handleToggleStatus` |
| **D. CentralAdminPanel.tsx** — botão "Redefinir senha" na linha da empresa | ✅ FEITO | Após "Editar", antes de "Suspender/Ativar", só para `isSuperAdmin`, com `Lock` icon, `disabled` e texto "Redefinindo..." |
| **Teste novo** — `tests/adminPasswordReset.test.ts` | ✅ FEITO | Cobre validação, lógica de reset, conferência de código via `fs.readFileSync` |
| **package.json** — script `test:admin-password-reset` | ✅ FEITO | Linha adicionada |

---

## 3. O que foi feito — arquivo por arquivo

### A. `server/adminPasswordReset.ts` (novo)
- **Linhas 1–100**: Lógica pura, sem banco, sem I/O externo
- **`validateResetInput(body)`**: Aceita `{}`, `undefined`, `null`; aceita `userId` UUID válido; recusa `userId` inválido; ignora `password` e campos extras; nunca vaza `password` no retorno
- **`resetCompanyAdminPassword(deps, { companyId, userId? })`**: Portas injetadas (`listCompanyAdmins`, `setUserPassword`, `generatePassword`, `log`); regras de negócio exatas (0 admin → 404 `NO_COMPANY_ADMIN`; vários sem `userId` → 409 `ADMIN_SELECTION_REQUIRED`; `userId` fora da lista → 404 `ADMIN_NOT_FOUND`; 1 admin sem `userId` → usa ele; sucesso → log `ADMIN_PASSWORD_RESET`; falha em `setUserPassword` → log `ADMIN_PASSWORD_RESET_FAILED` + erro 500 genérico **sem a senha** nem texto original do erro do Supabase)
- **`ResetError`**: Mesmo padrão de `ProvisionError` (statusCode, code, message)
- **Segurança**: Sem `Math.random`, `console.`, `fetch(`, `localStorage`, `sessionStorage`, `VITE_`, sem importar `supabaseClient`/`tenantRepository`/`server.ts`

### B. `server/tenantRepository.ts` (acréscimo)
- **`resetCompanyAdminPasswordAsSuperAdmin(actor, accessToken, companyId, rawBody)`** (aprox. linha 1040–1140):
  - `assertSuperAdminActor(actor)`, `assertValidUuid(companyId, 'company_id')`
  - `validateResetInput(rawBody)` → se falha, `TenantAccessError(400, code, message)`
  - `listCompanyAdmins`: consulta `company_members` (role `company_admin`, `is_active=true`) filtrando por `company_id`, depois `platform_profiles` (`is_active=true`) — **sempre filtrando por `company_id`**
  - `setUserPassword`: `adminClient.auth.admin.updateUserById(userId, { password })`; erro → `Error('PASSWORD_UPDATE_FAILED')` (texto fixo, nunca o do Supabase)
  - `generatePassword: generateProvisionalPassword` (reaproveitado de `newCompany`)
  - `log`: mesmo padrão de `createCompanyWithAdminLogin` (só ids e códigos, nível `info`)
  - Chama `resetCompanyAdminPassword` e converte `ResetError` em `TenantAccessError` para o `handleTenantRouteError`

### C. `server.ts` (duas alterações)
1. **Import** (linha ~115): `resetCompanyAdminPasswordAsSuperAdmin` adicionado ao import de `tenantRepository`
2. **Nova rota** (após `PATCH /api/central/companies/:companyId`, aprox. linha 1420):
   ```ts
   app.post('/api/central/companies/:companyId/reset-admin-password',
     sameOriginTestGuard, configRateLimiter, requireAuth, requireSuperAdmin, async (req, res) => {
       const result = await resetCompanyAdminPasswordAsSuperAdmin(...);
       res.setHeader('Cache-Control', 'no-store');
       return res.json(result);
     });
   ```
   - PATCH continua **antes** da nova rota (ordem preservada)
   - Resposta `200 { admin: { userId, email, fullName }, provisionalPassword }`
   - Erros via `handleTenantRouteError(res, err, 'Erro ao redefinir a senha.')`
   - **NÃO registra `req.body` nem resposta em log algum**
3. **Logout** (aprox. linha 1376): acrescido best-effort revogação
   ```ts
   const token = extractBearerToken(req);
   if (token) {
     try {
       await getSupabaseAdminClient().auth.admin.signOut(token);
     } catch { /* engole tudo */ }
   }
   ```
   - Mantém `buildClearRefreshCookie` e `{ success: true }` **sempre**
   - `requireAuth` **não** adicionado; rate limit **não** adicionado

### D. `src/components/CentralAdminPanel.tsx` (quatro alterações)
1. **Estados novos** (aprox. linha 305):
   ```ts
   const [createdAdminAccess, setCreatedAdminAccess] = useState<{ companyName: string; email: string; password: string; kind?: 'created' | 'reset' } | null>(null);
   const [resettingPasswordFor, setResettingPasswordFor] = useState<string | null>(null);
   ```
2. **Cartão "Empresa criada" / "Senha redefinida"** (aprox. linha 1010): Badge e texto condicionais a `kind === 'reset'`
   - `kind === 'reset'` → Badge "Senha redefinida" + aviso "Ela substitui a senha anterior do administrador."
   - Caso contrário → igual à 5b ("Empresa criada" + "Ela é a senha provisória do administrador.")
   - "Copiar acesso" e "Já anotei" inalterados
3. **`handleResetAdminPassword(company)`** (aprox. linha 590): função comum, não-hook
   - Demonstração → `setStatusNotice` visual-only + return
   - Sem token ou já resetando → return
   - Confirma com `window.confirm`
   - `fetch` com `Authorization: Bearer ${authAccessToken}`, body `'{}'`
   - Sucesso → `setCreatedAdminAccess({ ..., kind: 'reset' })` (senha **só no estado React**)
   - Erro → `setErrorMsg`
   - Finally → `setResettingPasswordFor(null)`
   - Erro 409 `ADMIN_SELECTION_REQUIRED` aparece como mensagem (escolha entre vários admins fica para depois)
4. **Botão na linha da empresa** (aprox. linha 1600): após "Editar", antes de "Suspender/Ativar"
   ```tsx
   {isSuperAdmin && (
     <Button variant="default" size="sm" onClick={() => handleResetAdminPassword(company)} disabled={resettingPasswordFor === company.id}>
       <Lock className="w-3.5 h-3.5" />
       <span>{resettingPasswordFor === company.id ? 'Redefinindo...' : 'Redefinir senha'}</span>
     </Button>
   )}
   ```
   - Ícone `Lock` do `lucide-react` (já usado no projeto)
   - Só aparece com `isSuperAdmin` (mesma condição dos outros botões da linha)

---

## 4. Não verificado
- Funcionamento real contra Supabase (precisa de credenciais configuradas)
- Fluxo completo de ponta a ponta no navegador
- Comportamento do logout com token Bearer real (o front já envia `Authorization: Bearer ${authAccessToken}` no `handleLogout` do `SessionProvider.tsx`, confirmado por leitura de código)

---

## 5. Arquivos alterados / criados

| Arquivo | Tipo |
|---------|------|
| `server/adminPasswordReset.ts` | **criado** |
| `server/tenantRepository.ts` | **alterado** (função `resetCompanyAdminPasswordAsSuperAdmin` adicionada) |
| `server.ts` | **alterado** (import + rota nova + logout com revogação) |
| `src/components/CentralAdminPanel.tsx` | **alterado** (estados, cartão, handler, botão) |
| `tests/adminPasswordReset.test.ts` | **criado** |
| `package.json` | **alterado** (script `test:admin-password-reset` adicionado) |
| `RELATORIO_ETAPA_5C.md` | **criado** |

---

## 6. Dúvidas ou desvios

1. **`handleLogout` já manda `Authorization: Bearer <accessToken>`?**  
   ✅ **Sim**. Em `src/app/SessionProvider.tsx` linha 378: `headers: authAccessToken ? { Authorization: \`Bearer ${authAccessToken}\` } : {}`. A revogação no servidor funcionará quando houver token válido.

2. **Empresa com vários administradores**  
   O erro 409 `ADMIN_SELECTION_REQUIRED` é retornado e exibido como mensagem de erro na UI. A escolha de qual administrador redefinir fica para uma etapa futura (fora do escopo).

3. **O cliente ainda não troca a própria senha**  
   "Esqueci minha senha" por e-mail, tela de troca de senha pelo próprio cliente e envio de e-mail estão **fora do escopo** desta etapa.

4. **Compatibilidade com 5b**  
   O campo `kind` em `createdAdminAccess` é opcional e defaults to `'created'`. A 5b não passa o campo, então o cartão continua exibindo "Empresa criada" exatamente como antes. Testes antigos que procuram "Empresa criada", "Esta senha aparece só agora", "Copiar acesso", "Já anotei" não quebram.

---

## 7. Comandos para a Emylle rodar (um por linha)

```bash
npm run lint
npm run test:admin-password-reset
npm run test:new-company
npm run test:platform-companies
npm run test:platform-tabs
npm run test:platform-shell
npm run test:modules-guard
npm run test:access
npm run test:login
npm run test:ui-base
npm run build
```

> **IMPORTANTE**: A Emylle deve rodar **todos** os comandos acima e **não deve fazer commit antes de mandar o relatório e a saída para a revisora conferir** (autenticação é área sensível).

Após aprovação da revisora:
```bash
git add package.json server.ts server/adminPasswordReset.ts server/tenantRepository.ts src/components/CentralAdminPanel.tsx tests/adminPasswordReset.test.ts RELATORIO_ETAPA_5C.md
git commit -m "Etapa 5c: redefinir senha do administrador e logout que revoga a sessao"
git push
```

> **Nota**: Eu (IA) **NÃO** executo os comandos acima — apenas listo para a Emylle rodar.
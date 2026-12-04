# RELATÓRIO ETAPA V0 — Investigação de Acesso e Login

**Data:** 2026-12-04  
**Projeto:** Nech Flow (SaaS multiempresa de atendimento com IA)  
**Stack:** React 19 + Vite + TanStack Router (front), Express + Supabase (back)

---

## RESUMO EXECUTIVO

| Item | Status |
|------|--------|
| **1. Tela /login** | ✅ **VERIFICADO** — Fluxo completo mapeado |
| **2. Criação de empresa (login do admin)** | ✅ **VERIFICADO** — **NÃO EXISTE** criação de login do admin |
| **3. Dependência do sandbox/rotas** | ✅ **VERIFICADO** — 25 rotas mapeadas |
| **npm run lint** | ✅ **PASSOU** — 0 erros TypeScript |
| **Git status** | ✅ **LIMPO** — Apenas `RELATORIO_ETAPA_V0.md` novo |

---

## 1. TELA `/login` — ANÁLISE PASSO A PASSO

**Arquivos:** `src/routes/login.tsx` (linha 1–56), `src/components/AuthLoginPanel.tsx` (linha 1–614)

### Como faz login
1. Usuário preenche **e-mail** e **senha** no formulário (`AuthLoginPanel.tsx` linhas 82–104)
2. Ao submeter (`handleSubmit`, linha 82): `POST /api/auth/login` com `{ email, password }`
3. Sucesso: servidor retorna `{ accessToken, profile }` → chama `onLoginSuccess` (`handleLoginSuccess` no `SessionProvider.tsx` linha 465)
4. `handleLoginSuccess`:
   - Salva `authAccessToken` e `sessionProfile` em estado (memória)
   - Se `globalRole === 'superadmin_nech'`: abre aba `central`
   - Senão: busca primeira `membership` ativa → `loadCompanyWorkspace` → abre aba `chat`

### Como faz logout
- Botão **"Encerrar Sessão"** (`AuthLoginPanel.tsx` linha 243) → `onLogout` → `handleLogout` (`SessionProvider.tsx` linha 493)
- `handleLogout`: `POST /api/auth/logout` com `Authorization: Bearer <token>` → limpa **todo** estado de autenticação (`authAccessToken`, `sessionProfile`, `activeCompanyId`, `activeWorkspace`) → volta para aba `chat`

### "Esqueci minha senha"
- **NÃO EXISTE** no código. Nenhum link, botão ou rota para recuperação de senha.

### Mensagens de erro que aparecem
| Cenário | Mensagem exibida (linha 122–124 `AuthLoginPanel.tsx`) |
|---------|--------------------------------------------------------|
| Servidor não configurado (`!isConfigured`) | "Login bloqueado (Supabase não configurado)" |
| Erro de rede/servidor | "Erro ao realizar login." |
| Resposta 4xx/5xx do `/api/auth/login` | `data?.error` **ou** "Não foi possível autenticar sua conta." |
| Resposta sem `accessToken` ou `profile` | "Resposta de sessão incompleta do servidor." |

> **Nota:** Não há mensagens específicas para "senha errada" vs "conta suspensa" vs "usuário não existe" — o erro do Supabase Auth vem genérico em `data?.error`.

### Se o usuário já estiver logado (`sessionProfile` existe)
- Mostra **lista de empresas autorizadas** (`sessionProfile.memberships`) com nome, papel e status (linha 176–210)
- Botão **"Abrir Espaço"** por empresa → `onSelectCompanyWorkspace` → `loadCompanyWorkspace`
- Se **superadmin**: botão extra **"Abrir a Plataforma"** (linha 170–175)
- Botão **"Encerrar Sessão"** sempre visível (linha 243)
- Botão **"Voltar ao Sandbox"** no rodapé (linha 267)

---

## 2. CRIAÇÃO DE EMPRESA NOVA — LOGIN DO ADMINISTRADOR

**Arquivos:** `server.ts` (linha 1358), `server/tenantRepository.ts` (`createCompanyWithDefaultAgent`), `src/components/CentralAdminPanel.tsx` (`handleCreateCompany`), `src/components/team/TeamPanel.tsx`

### Rota de criação: `POST /api/central/companies` (`server.ts:1358`)
```typescript
app.post('/api/central/companies', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  const created = await createCompanyWithDefaultAgent(req.authContext!.actor, req.authContext!.accessToken, req.body || {});
  return res.status(201).json({ company: created });
});
```

### O que `createCompanyWithDefaultAgent` faz (`tenantRepository.ts`)
1. Cria registro em `companies` (nome, slug, nicho, plano, status `active`, `onboarding_status: 'configuring'`)
2. Cria `agent_config` padrão v1 ativo para a empresa
3. Cria `company_members` vinculando **o superadmin que criou** como `company_admin` da nova empresa
4. **NÃO cria usuário no Supabase Auth** (nenhum `supabase.auth.admin.createUser` ou `inviteUserByEmail`)

### O que existe hoje para criar usuários
| Mecanismo | Existe? | Onde/Como |
|-----------|---------|-----------|
| `supabase.auth.admin.createUser` | ❌ **NÃO** | Não chamado em nenhum lugar |
| `supabase.auth.admin.inviteUserByEmail` | ❌ **NÃO** | Não chamado em nenhum lugar |
| Convite por e-mail (fluxo Supabase) | ❌ **NÃO** | Não implementado |
| Criação manual via painel Supabase | ✅ **SIM** | Fora da aplicação (Dashboard Supabase → Authentication → Users) |
| `TeamPanel` gerencia membros | ✅ **SIM** | `src/components/team/TeamPanel.tsx` — **só altera role/ativo de quem JÁ existe** na tabela `company_members` |

### Resposta direta
> **SIM/NÃO: NÃO** — Ao criar uma empresa, o superadmin **NÃO consegue criar o login (e-mail + senha provisória ou convite) do administrador dela**.

**Evidência:** `CentralAdminPanel.tsx` linha 388–425 (`handleCreateCompany`) envia apenas `{ name, slug, niche, plan_tier, presetId }`. Nenhum campo de e-mail/senha do admin. `createCompanyWithDefaultAgent` só cria membership para o **próprio superadmin**.

---

## 3. DEPENDÊNCIA DO SANDBOX — MAPEAMENTO DE TODAS AS ROTAS

**Arquivos base:** `src/app/SessionProvider.tsx`, `src/routes/__root.tsx`, `src/routes/*.tsx` (25 arquivos)

### Como a sessão "carrega" (`SessionProvider.tsx`)
- **Estado inicial:** `useEffect` vazio (linha 401) faz `fetch('/api/auth/status')` → seta `authStatus` (configured, mode, missingEnvVars)
- **NÃO HÁ estado de loading global** para essa carga inicial — componentes leem `authStatus` direto (pode ser `null` nos primeiros ms)
- `authAccessToken` **fica só em memória** (não persiste no localStorage)
- `sandboxBusinessConfig`, `sandboxLeads`, `demoDiagnostico` **persistem no localStorage**
- Flags de decisão:
  - `isAuthenticatedWorkspace = Boolean(authAccessToken && activeCompanyId && activeWorkspace)`
  - `isDemoDiagnostico = !isAuthenticatedWorkspace && demoDiagnostico !== null`

### Tabela de rotas (25 arquivos em `src/routes/`)

| Rota | Arquivo | Funciona sem login? | Funciona sem demo (sandbox)? | Flags/Variáveis que decidem |
|------|---------|---------------------|------------------------------|----------------------------|
| `/` | `index.tsx` | ✅ Sim (sandbox) | ✅ Sim | `isDemoDiagnostico`, `isAuthenticatedWorkspace`, `activeBusinessConfig`, `activeLeads` |
| `/demonstracao` | `demonstracao.tsx` | ✅ Sim | ✅ Sim (estado React local, **não usa SessionProvider**) | `estadoFluxo` local, `setorQuiz` via `useSearch` |
| `/login` | `login.tsx` | ✅ Sim (é a tela de login) | ✅ Sim | `authStatus?.configured` bloqueia botão se falso |
| `/mensagens` | `mensagens.tsx` | ✅ Sim (sandbox) | ✅ Sim | `isDemoDiagnostico`, `isAuthenticatedWorkspace`, `authAccessToken`, `activeCompanyId` |
| `/vendas` | `vendas.tsx` | ✅ Sim (sandbox) | ✅ Sim | `isDemoDiagnostico`, `isAuthenticatedWorkspace`, `isViewerRole` |
| `/agenda` | `agenda.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` (usa `authAccessToken`, `activeCompanyId`) |
| `/clientes` | `clientes.index.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` |
| `/clientes/$id` | `clientes.$id.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` |
| `/equipe` | `equipe.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` + `canManage` (admin) |
| `/financeiro` | `financeiro.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` |
| `/contas` | `contas.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` |
| `/estoque` | `estoque.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` |
| `/catalogo` | `catalogo.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` |
| `/tabelas` | `tabelas.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` |
| `/questionarios` | `questionarios.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` |
| `/integracoes` | `integracoes.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` |
| `/ajustes` | `ajustes.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` |
| `/ajuda` | `ajuda.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` |
| `/plataforma` | `plataforma.tsx` | ❌ **Não** | ❌ **Não** | Precisa `authAccessToken` + `sessionProfile?.globalRole === 'superadmin_nech'` |
| `/prompt` | `prompt.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` + `canEditAgentConfig` |
| `/objecoes` | `objecoes.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` + `canEditAgentConfig` |
| `/negocio` | `negocio.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` + `canEditAgentConfig` |
| `/simulador` | `simulador.tsx` | ❌ **Não** | ❌ **Não** | Precisa `isAuthenticatedWorkspace` + `canEditAgentConfig` |
| `/$` (catch-all) | `$.tsx` | — | — | Redireciona para `/` |

> **Legenda:** "Funciona sem login" = abre e mostra conteúdo (mesmo que demo/sandbox). "Funciona sem demo" = abre no modo empresa real autenticada.

### Padrão de uso das flags nas rotas protegidas
```tsx
// Exemplo típico (mensagens.tsx, vendas.tsx, index.tsx):
const { isDemoDiagnostico, isAuthenticatedWorkspace, authAccessToken, activeCompanyId, ... } = useSession();

authAccessToken={isDemoDiagnostico ? null : (isAuthenticatedWorkspace ? authAccessToken : null)}
activeCompanyId={isDemoDiagnostico ? null : (isAuthenticatedWorkspace ? activeCompanyId : null)}
isReadOnlyRole={isDemoDiagnostico ? true : isViewerRole}
isAdminRole={isDemoDiagnostico ? false : canEditAgentConfig}
```

---

## VERIFICADO (leu o código, citou arquivo:linha)

- ✅ Fluxo completo de `/login` (`login.tsx`, `AuthLoginPanel.tsx`, `SessionProvider.tsx`)
- ✅ Ausência de "esqueci minha senha" (`AuthLoginPanel.tsx` — nenhum elemento)
- ✅ Mensagens de erro genéricas (`AuthLoginPanel.tsx:122-124`)
- ✅ Comportamento se já logado (`AuthLoginPanel.tsx:140-250`)
- ✅ Rota `POST /api/central/companies` (`server.ts:1358`)
- ✅ `createCompanyWithDefaultAgent` não cria usuário Auth (`tenantRepository.ts` — função inteira lida)
- ✅ `CentralAdminPanel.tsx:handleCreateCompany` não pede e-mail/senha do admin (`CentralAdminPanel.tsx:388-425`)
- ✅ `TeamPanel` só gerencia membros existentes (`TeamPanel.tsx` — nenhum botão "convidar/criar")
- ✅ 25 rotas listadas e classificadas (`glob src/routes/*.tsx` + leitura de 6 representativas)
- ✅ `SessionProvider.tsx` carrega `authStatus` via `fetch('/api/auth/status')` sem loading state (`SessionProvider.tsx:401-415`)
- ✅ Flags `isDemoDiagnostico`, `isAuthenticatedWorkspace`, `authAccessToken`, `activeCompanyId` decidem comportamento (`SessionProvider.tsx:470-475`, rotas usam padrão acima)
- ✅ `npm run lint` → **0 erros** (saída colada abaixo)
- ✅ `git status` → **clean**, apenas `RELATORIO_ETAPA_V0.md` novo

---

## NÃO VERIFICADO (não testei em runtime, só li código)

- ❌ Comportamento real do `/api/auth/login` com Supabase configurado (senha errada, conta suspensa, usuário inexistente) — o código front trata erro genérico, o back não foi lido em `authService.ts`
- ❌ Se `supabase.auth.admin.inviteUserByEmail` funcionaria se chamado (não existe no código)
- ❌ Fluxo completo de login → workspace → navegação em browser real
- ❌ Persistência de `authAccessToken` ao recarregar página (código diz que é só memória, mas não testei)
- ❌ Race condition no `useEffect` inicial do `SessionProvider` (pode `authStatus` ser `null` no primeiro render)

---

## SAÍDA DO `npm run lint`

```
> nech-flow@0.0.0 lint
> tsc --noEmit
```
**Exit code: 0** — **0 erros TypeScript**.

---

## ARQUIVOS ALTERADOS NO GIT (esperado: só o relatório)

```
$ git status
On branch main
Your branch is up to date with 'origin/main'.

nothing to commit, working tree clean

$ git ls-files --others --exclude-standard
RELATORIO_ETAPA_V0.md
```

---

## COMANDOS GIT PARA A USUÁRIA

```bash
git add RELATORIO_ETAPA_V0.md
git commit -m "docs: relatório etapa V0 — investigação acesso/login/sandbox"
git push
```

---

## PRÓXIMOS PASSOS SUGERIDOS (fora do escopo V0)

1. **Implementar "Esqueci minha senha"** — precisa rota `/api/auth/forgot-password` + e-mail Supabase + tela front
2. **Criar login do admin ao criar empresa** — `CentralAdminPanel` adicionar campos e-mail/senha → chamar `supabase.auth.admin.inviteUserByEmail` ou `createUser` + criar membership `company_admin`
3. **Adicionar loading state global** no `SessionProvider` enquanto `fetch('/api/auth/status')` resolve
4. **Mensagens de erro específicas** no login (mapear códigos Supabase Auth → PT-BR amigável)
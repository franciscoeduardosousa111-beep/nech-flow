# Relatório de Correção da Etapa 1 — Trava de Acesso

**Data:** 05/12/2026  
**Commit base:** 8ab1c09 (ETAPA 1: Trava de acesso na raiz)  
**Branch:** main  

---

## Resumo

Esta correção resolve 4 problemas identificados na auditoria da Etapa 1 (commit 8ab1c09). Todas as correções foram feitas nos arquivos permitidos, sem enfraquecer testes existentes, sem alterar regras de negócio de empresa real/demo, e sem introduzir VITE_ em chaves privadas.

---

## 1. BOTÃO "SAIR" QUEBRADO (Grave) ✅ CORRIGIDO

**Problema:** Em `src/app/AppLayout.tsx` (~linha 570), o `onClick` do botão "Sair" chamava `useSession()` dentro do handler — isso causa "Invalid hook call" e o logout nunca acontecia.

**Solução:**
- Pegou `handleLogout` do `useSession()` **no corpo do componente** `AppLayout` (linha ~52)
- Passou como parâmetro para `buildTopbar` (adicionado ao `BuildTopbarParams`)
- No `onClick` usa apenas: `await handleLogout(); navigate({ to: '/login', replace: true });`

**Arquivos alterados:**
- `src/app/AppLayout.tsx` — destructuring de `handleLogout`, interface `BuildTopbarParams`, chamada de `buildTopbar`

**Teste de regressão adicionado:** `tests/access.test.ts` — lê `AppLayout.tsx` e falha se `buildTopbar` contiver `useSession(`

---

## 2. REDIRECIONAMENTO NA RENDERIZAÇÃO ✅ CORRIGIDO

**Problema:** Em `src/routes/__root.tsx`, `login.tsx` e `plataforma.tsx`, `navigate()` era chamado **durante a renderização** e havia `return null` antes dos hooks.

**Solução:**
- Todos os hooks permanecem no topo dos componentes
- Redirecionamentos movidos para `useEffect` (dependências: `decision` / `isLoggedIn` / `isSuperadmin`)
- Enquanto redireciona, devolve `null` (tela de loading neutra)

**Arquivos alterados:**
- `src/routes/__root.tsx` — `useEffect` para `decision`, tela de loading unificada
- `src/routes/login.tsx` — `useEffect` para redirect baseado em `isLoggedIn` + `isSuperadmin`
- `src/routes/plataforma.tsx` — `useEffect` para redirect baseado em `!isLoggedIn || !isSuperadmin`

---

## 3. SUPERADMIN APÓS LOGIN ✅ CORRIGIDO

**Problema:** Hoje logado em `/login` → `"/"`. Para superadmin deve ir para `/plataforma`.

**Solução:**
- Em `accessGuard.ts`: adicionada decisão `'redirect:/plataforma'` (logado + superadmin + `/login`)
- Logado não-superadmin continua indo para `"/"`
- Nova decisão tratada em `__root.tsx` (via `useEffect`) e `login.tsx` (via `useEffect`)

**Arquivos alterados:**
- `src/app/accessGuard.ts` — novo tipo `AccessDecision`, lógica em `decideAccess`
- `src/routes/__root.tsx` — handle `redirect:/plataforma` no `useEffect`
- `src/routes/login.tsx` — redirect para `/plataforma` se superadmin

**Testes adicionados (sem remover/enfraquecer existentes):**
- `tests/access.test.ts` — 3 novos testes para Superadmin (`redirect:/plataforma` no `/login`, permite `/plataforma`, permite `/`)
- 16 novos testes para `allowDevSandbox` (visitante com sandbox ativo)

---

## 4. CHAVE DO SANDBOX LOCAL (Regra 10) ✅ IMPLEMENTADA

**Problema:** Regra 10 da Etapa 1 ficou sem fazer — permitir visitante em DEV local com flag.

**Solução:**
- Em `decideAccess`: parâmetro opcional `allowDevSandbox` (padrão `false`)
- Quando `true`: visitante passa em **qualquer rota exceto `/plataforma`**
- Em `__root.tsx`: `allowDevSandbox = import.meta.env.DEV === true && import.meta.env.VITE_ALLOW_SANDBOX === 'true'`
- Em build de produção: sempre `false` (Vite não injeta `VITE_ALLOW_SANDBOX`)

**Arquivos alterados:**
- `src/app/accessGuard.ts` — parâmetro `allowDevSandbox` na interface e lógica
- `src/routes/__root.tsx` — cálculo do `allowDevSandbox`
- `src/vite-env.d.ts` — **novo arquivo** para tipar `import.meta.env`

**Como a usuária liga (apenas no DEV local, nunca na Railway):**
1. Criar arquivo `.env.local` na raiz do projeto:
   ```bash
   VITE_ALLOW_SANDBOX=true
   ```
2. Reiniciar o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```

**Testes adicionados:**
- 16 testes cobrindo todas as rotas com `allowDevSandbox=true` (permitem) e `false` (bloqueiam)
- `/plataforma` **sempre bloqueada** para visitante, mesmo com sandbox ativo

---

## Verificação (Saída Real)

| Comando | Resultado |
|---------|-----------|
| `npm run lint` | ✅ 0 erros |
| `npm run build` | ✅ Sucesso |
| `npm run test:access` | ✅ 72 testes passam (54 originais + 18 novos) |
| `npm run test:demo-session` | ✅ 43 testes passam |
| `npm run test:demo-d4` | ✅ 34 testes passam |
| `npm run test:demo-d41` | ✅ 26 testes passam |
| `npm run test:modules` | ✅ 16 testes passam |
| `npm run test:verticals` | ✅ 11 testes passam |
| `npm run test:session` | ⚠️ 19 passam, 5 skipped, **1 falha pré-existente** (`spawn npx ENOENT` no Windows — **não é regressão**, é limitação do ambiente de teste) |

---

## Arquivos Alterados (git status)

```
modified:   src/app/AppLayout.tsx
modified:   src/app/accessGuard.ts
modified:   src/routes/__root.tsx
modified:   src/routes/login.tsx
modified:   src/routes/plataforma.tsx
modified:   tests/access.test.ts
untracked:  src/vite-env.d.ts
```

---

## Tabela FEITO / PARCIAL / NÃO FEITO

| Item | Status | Evidência |
|------|--------|-----------|
| 1. Botão "Sair" quebrado | ✅ FEITO | `AppLayout.tsx`: `handleLogout` passado por parâmetro; teste de regressão em `access.test.ts` |
| 2. Redirecionamento na renderização | ✅ FEITO | `__root.tsx`, `login.tsx`, `plataforma.tsx`: todos usam `useEffect` |
| 3. Superadmin após login | ✅ FEITO | `accessGuard.ts`: nova decisão `redirect:/plataforma`; tratada no root e login; testes adicionados |
| 4. Chave sandbox local (Regra 10) | ✅ FEITO | `allowDevSandbox` em `decideAccess` + `__root.tsx`; `vite-env.d.ts` para types; testes adicionados |
| Teste regressão botão Sair | ✅ FEITO | `tests/access.test.ts`: lê `AppLayout.tsx` e falha se `buildTopbar` tem `useSession(` |

---

## O que NÃO foi alterado (conforme regras)

- ❌ `server.ts`, `server/`, `supabase/` — não tocados
- ❌ `demo/`, sessão/cookie — não tocados
- ❌ `tests/session.test.ts` — **não mexido** (falha pré-existente de ambiente Windows)
- ❌ Nenhum teste antigo removido ou enfraquecido
- ❌ Empresa real e demo não mudaram
- ❌ Nenhum `VITE_` em chave privada (apenas `VITE_ALLOW_SANDBOX` que é flag de DEV, lida via `import.meta.env`)

---

## Comandos Git para Commit

```bash
git add src/app/AppLayout.tsx
git add src/app/accessGuard.ts
git add src/routes/__root.tsx
git add src/routes/login.tsx
git add src/routes/plataforma.tsx
git add tests/access.test.ts
git add src/vite-env.d.ts
git commit -m "ETAPA 1 CORREÇÃO: fixa botão Sair (hook inválido), redirecionamentos em useEffect, superadmin vai para /plataforma, allowDevSandbox (Regra 10), testes de regressão"
```
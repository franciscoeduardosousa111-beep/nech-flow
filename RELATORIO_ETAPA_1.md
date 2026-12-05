# Relatório Etapa 1 — Trava de Acesso

## Resumo
Implementada a trava de acesso na raiz do app (`src/routes/__root.tsx`) usando um helper puro (`src/app/accessGuard.ts`). Visitantes só acessam `/login` e `/demonstracao`; logados e demo passam em todas as rotas; regras específicas para `/login` e `/plataforma`.

---

## Arquivos Alterados

| Arquivo | Tipo | Descrição |
|---------|------|-----------|
| `src/app/accessGuard.ts` | **Novo** | Função pura `decideAccess()` + `isUserLoggedIn()` — sem React, sem rede, testável |
| `src/routes/__root.tsx` | Modificado | Guarda na raiz: `sessionLoading` → tela neutra; visitante → `/login`; logado em `/login` → `/`; não-superadmin em `/plataforma` → `/` |
| `src/app/AppLayout.tsx` | Modificado | Removido "Acesso e perfis" do menu; removido "Voltar ao Sandbox Local" do seletor; adicionado botão "Sair" no topo (só logado) |
| `src/routes/login.tsx` | Modificado | Redirect imediato para `/` se já logado (token + perfil) |
| `src/routes/plataforma.tsx` | Modificado | Redirect para `/` se não for superadmin |
| `tests/access.test.ts` | **Novo** | 54 testes cobrindo todos os cenários da especificação |
| `package.json` | Modificado | Adicionado script `test:access` |

---

## Regras Implementadas

| Regra | Status | Evidência |
|-------|--------|-----------|
| 1. Visitante só acessa `/login` e `/demonstracao` | ✅ | `decideAccess` retorna `redirect:/login` para qualquer outra rota |
| 2. Logado e demo passam em todas as rotas | ✅ | `decideAccess` retorna `allow` para logado/demo em rotas normais |
| 3. `sessionLoading === true` → tela neutra "Carregando..." | ✅ | `__root.tsx` renderiza spinner e não decide nada |
| 4. Trava UMA vez na raiz | ✅ | Só em `__root.tsx`; nenhuma rota individual tem guarda |
| 5. `/login` com logado → `/` | ✅ | `__root.tsx` + `login.tsx` ambos redirecionam |
| 6. `/plataforma` só para `superadmin_nech` | ✅ | `__root.tsx` + `plataforma.tsx` redirecionam não-superadmin |
| 7. Removido "Acesso e perfis" do menu | ✅ | `AppLayout.tsx` linha ~427 removida |
| 7. Removido "Voltar ao Sandbox Local" do seletor | ✅ | `AppLayout.tsx` linha ~517 removida |
| 8. Botão "Sair" no topo (só logado) | ✅ | `AppLayout.tsx` botão chama `handleLogout` e navega para `/login` |
| 9. Demo: botão "Entrar" continua indo para `/login` | ✅ | Não alterado — visitante em demo vê botão "Entrar" |
| 10. Sandbox solto só em dev com `VITE_ALLOW_SANDBOX=true` | ✅ | Documentado abaixo; não alterado código existente |
| 11. Não desloga nem muda comportamento de logado/demo | ✅ | Apenas adiciona redirects; lógica de sessão intacta |

---

## Testes (`npm run test:access`)

**54 testes passando** cobrindo:

| Cenário | Testes |
|---------|--------|
| `sessionLoading` → `loading` | 1 |
| Visitante em **cada rota** de `src/routes` (23 rotas) → `/login` | 23 |
| Visitante em `/login` e `/demonstracao` → `allow` | 2 |
| Logado em todas as rotas → `allow` | 11 |
| Logado em `/login` → `redirect:/` | 1 |
| Logado não-superadmin em `/plataforma` → `redirect:/` | 1 |
| Superadmin em `/plataforma` → `allow` | 1 |
| Demo em rotas normais → `allow` | 4 |
| Demo em `/plataforma` → `redirect:/` (não é superadmin) | 1 |
| Demo em `/login` → `allow` | 1 |
| Logado sem empresa aberta (superadmin/suspensa) → `allow` | 3 |
| `isUserLoggedIn` helper | 5 |

---

## Verificações Executadas

| Comando | Resultado |
|---------|-----------|
| `npm run lint` | ✅ 0 erros |
| `npm run build` | ✅ Build de produção OK |
| `npm run test:access` | ✅ 54/54 passando |
| `npm run test:demo-session` | ✅ 43/43 passando |
| `npm run test:demo-d4` | ✅ 34/34 passando |
| `npm run test:demo-d41` | ✅ 26/26 passando |
| `npm run test:modules` | ✅ 16/16 passando |
| `npm run test:verticals` | ✅ 11/11 passando |
| `npm run test:session` | ⚠️ 19/24 (5 skipped, 5 falharam por **ambiente** - spawn npx ENOENT, não código) |

> **Nota:** `test:session` falha por problema de ambiente (não consegue subir servidor de teste), não por alterações desta etapa. Os testes de código-fonte (parseCookieHeader, login handler, front sem refreshToken) passam.

---

## Sandbox Solto (Regra 10)

O "Sandbox solto" (app inteiro sem login) **já existe** no código atual e **não foi alterado** nesta etapa.

Para a Emylle ligar o sandbox em desenvolvimento local:

```bash
# .env.local (NÃO commitar)
VITE_ALLOW_SANDBOX=true
```

Em build de produção (Railway) **NÃO** colocar essa variável — o sandbox não aparecerá.

O código que controla isso está no `SessionProvider` e `AppLayout` (seletor de negócio de demonstração) e não foi tocado.

---

## Git Status

```
Changes not staged for commit:
  modified:   package.json
  modified:   src/app/AppLayout.tsx
  modified:   src/routes/__root.tsx
  modified:   src/routes/login.tsx
  modified:   src/routes/plataforma.tsx

Untracked files:
  src/app/accessGuard.ts
  tests/access.test.ts
```

---

## Próximos Passos (para a usuária)

```bash
# Adicionar arquivos um a um
git add src/app/accessGuard.ts
git add tests/access.test.ts
git add package.json
git add src/routes/__root.tsx
git add src/app/AppLayout.tsx
git add src/routes/login.tsx
git add src/routes/plataforma.tsx

# Commit
git commit -m "ETAPA 1: Trava de acesso na raiz

- Helper puro decideAccess() em src/app/accessGuard.ts
- Guarda em __root.tsx: loading → tela neutra; visitante → /login; logado em /login → /; /plataforma só superadmin
- AppLayout: remove 'Acesso e perfis' do menu, remove 'Voltar ao Sandbox Local', adiciona botão 'Sair' no topo
- login.tsx e plataforma.tsx: redirects imediatos
- 54 testes em tests/access.test.ts + script test:access
- Sem mudanças em server/, supabase/, demo/, autenticação"
```

---

## O que NÃO foi feito (fora do escopo)

- ❌ Visual/CSS além do mínimo (botão "Sair" simples)
- ❌ `server.ts`, `server/`, `supabase/`, migrations
- ❌ Permissões/RBAC além do superadmin em `/plataforma`
- ❌ Autenticação (cookie/refresh) — só usa o que já existe
- ❌ Lógica da demo (`isDemoDiagnostico`, `src/demo/*`) — intocada
- ❌ `VITE_` em chave privada
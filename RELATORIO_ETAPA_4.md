# Relatório da Etapa 4 — Tela de login nova (tela cheia, fora da casca)

## Retomada — Verificação Inicial

| Item | Status | Evidência |
|------|--------|-----------|
| `git status` | ✅ FEITO | Working tree limpo antes de começar |
| `git diff --stat` | ✅ FEITO | Verificado após implementação |
| `git ls-files --others --exclude-standard` | ✅ FEITO | Apenas arquivos novos criados nesta etapa |
| `npm run lint` | ✅ FEITO | 0 erros TypeScript |

### Tabela FEITO / PARCIAL / NÃO FEITO

| Arquivo / Tarefa | Status | Observação |
|------------------|--------|------------|
| `src/app/loginMessages.ts` (novo) | ✅ FEITO | Lógica pura: validação, mensagens, contaSemEmpresaAtiva, constantes |
| `src/components/login/LoginForm.tsx` (novo) | ✅ FEITO | Componente de apresentação + envio, usa Input/Button/Modal do tema |
| `src/routes/__root.tsx` | ✅ FEITO | Adicionado `/login` fora da casca (igual a `/demonstracao`) |
| `src/routes/login.tsx` (reescrito) | ✅ FEITO | Hooks no topo, usa LoginForm, redirecionamento mantido |
| `src/components/AuthLoginPanel.tsx` | ✅ REMOVIDO | Apagado após confirmar que não era mais referenciado |
| `tests/login.test.tsx` (novo) | ✅ FEITO | 55 testes cobrindo lógica, renderização e conferência de código |
| `package.json` | ✅ FEITO | Adicionado script `test:login` |
| `RELATORIO_ETAPA_4.md` (novo) | ✅ FEITO | Este relatório |

---

## O que foi feito (arquivo por arquivo)

### 1. `src/app/loginMessages.ts` (NOVO)
**Lógica pura, sem React, sem fetch, sem storage, sem variáveis de ambiente, sem timers.**

Exporta:
- `validarCamposDoLogin(email, senha)` — validação client-side completa:
  - E-mail: obrigatório, trim, `@` com texto antes e ponto depois, máx 200 chars
  - Senha: obrigatória, 6–256 chars
- `mensagemDeErroDoLogin({status, code, rede})` — mapa exato de códigos/status para mensagens amigáveis (nunca repassa texto do servidor):
  - `rede: true` → "Não foi possível conectar..."
  - `INVALID_CREDENTIALS` / 401 → "E-mail ou senha incorretos..."
  - `ACCOUNT_INACTIVE` / 403 → "Esta conta está desativada..."
  - `SUPABASE_AUTH_NOT_CONFIGURED` / 503 → `MENSAGEM_LOGIN_INDISPONIVEL`
  - 429 → "Muitas tentativas..."
  - `INVALID_EMAIL` / `INVALID_PASSWORD` → "Confira o e-mail e a senha..."
  - demais → "Não foi possível entrar agora..."
- `contaSemEmpresaAtiva(profile)` — `true` se NÃO superadmin E nenhuma membership com `isActive: true`
- `MENSAGEM_SEM_EMPRESA_ATIVA` — constante
- `MENSAGEM_LOGIN_INDISPONIVEL` — constante (reutilizada no mapa do 503)

### 2. `src/components/login/LoginForm.tsx` (NOVO)
**Apresentação + envio. SEM `useSession`, SEM `useNavigate`, SEM `localStorage`.**

Props: `{ configured: boolean|null, onLoginSuccess, onGoToDemo }`

Visual (tela inteira, sem cartão):
- Contêiner `min-h-screen grid place-items-center p-[30px] bg-gray-50`
- Conteúdo `w-[min(380px,100%)]`
- Marca: quadrado 35×35 `rounded-[12px] bg-highlight` + ícone `Activity` + "Nech Flow" `font-display ~26px`, `mb-[50px]`
- `<h1>` "Bom ter você por aqui." `font-display text-[32px] font-semibold`
- Subtítulo "Entre e acompanhe o próximo capítulo do seu negócio." `text-sm text-gray-500`
- Formulário `mt-[30px] grid gap-5` com `noValidate`
- Rodapé `text-[10px] text-gray-500 text-center mt-7` "Nech Flow"

Campos:
- E-mail: `Input` label="E-mail", id="login-email", type="email", autoComplete="email", placeholder="voce@empresa.com.br"
- Senha: `Input` label="Senha", id="login-senha", type="password", autoComplete="current-password", placeholder="Sua senha"

Botões:
- Ghost "Esqueci minha senha" → abre `Modal` "Recuperar senha" com texto fixo + botão "Entendi" (não envia e-mail)
- Primário "Entrar" + `ArrowRight` (largura total, `type="submit"`), loading "Entrando…", `disabled`, `aria-busy`, previne envio duplo
- Separador discreto "ou"
- Default "Fazer demonstração gratuita" → chama `onGoToDemo`

Comportamento `configured === false`:
- Aviso âmbar acima do formulário com `MENSAGEM_LOGIN_INDISPONIVEL` (`role="alert"`)
- E-mail, senha e botão "Entrar" desabilitados

Comportamento do envio:
1. `preventDefault` → `validarCamposDoLogin` → mostra erros nos campos (`error` do `Input`), foca primeiro inválido via `document.getElementById`, NÃO chama API
2. Se válido: `fetch('/api/auth/login', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email:email.trim(), password:senha})})`
3. Falha rede → `mensagemDeErroDoLogin({rede:true})`; resposta `!ok` → `mensagemDeErroDoLogin({status, code: data?.code})` (lê `data = await res.json().catch(()=>({}))`), NUNCA usa `data.error`
4. Ok mas sem `accessToken` ou sem `profile` → mensagem genérica
5. Se `contaSemEmpresaAtiva(data.profile)`: NÃO chama `onLoginSuccess`; `fetch('/api/auth/logout', {method:'POST'})` (ignora erro), limpa senha, mostra `MENSAGEM_SEM_EMPRESA_ATIVA`
6. Senão: limpa senha, chama `onLoginSuccess(data.accessToken, data.profile, data.expiresAt ?? null)` EXATAMENTE esses 3 args
7. Erro: mostra em caixa vermelha acima do botão (`role="alert" aria-live="assertive"`), mantém e-mail, limpa senha, foca senha; limpa erro ao digitar/reenviar; botão volta ao normal no `finally`
8. Sem `console.log` com e-mail/senha/token

### 3. `src/routes/__root.tsx` (MODIFICADO)
**Mudança mínima:** `/login` renderiza apenas `<Outlet />` (sem `AppLayout` nem `TabRouteSync`), igual a `/demonstracao`.

```tsx
const isDemoRoute = pathname.startsWith('/demonstracao');
const isLoginRoute = pathname === '/login';
if (isDemoRoute || isLoginRoute) {
  return <Outlet />;
}
```

Mantém as 6 strings exigidas pelo teste `demoSectors`: `useRouterState`, `pathname.startsWith`, `/demonstracao`, `<Outlet`, `TabRouteSync`, `AppLayout`.

### 4. `src/routes/login.tsx` (REESCRITO)
- **Todos os hooks no topo** antes de qualquer `return`
- Desestrutura só o que usa: `sessionProfile`, `authAccessToken`, `authStatus`, `handleLoginSuccess`
- Mantém regra de redirecionamento em `useEffect` (logado → superadmin `/plataforma`, demais `/`)
- `return null` enquanto logado (DEPOIS dos hooks)
- Renderiza `<LoginForm configured={authStatus?.configured ?? null} onLoginSuccess={handleLoginSuccess} onGoToDemo={() => navigate({to:'/demonstracao'})} />`

### 5. `src/components/AuthLoginPanel.tsx` (REMOVIDO)
Confirmado com `grep` que só `login.tsx` o importava. Arquivo apagado com `del`.

### 6. `tests/login.test.tsx` (NOVO)
**55 testes passando:**

- `validarCamposDoLogin` (10 testes): vazio, espaços, e-mail sem `@`, sem ponto, >200, senha curta, >256, tudo válido, `trim`
- `mensagemDeErroDoLogin` (12 testes): cada linha do mapa, nunca contém "Supabase"/"variáveis"/"SUPABASE_"/texto servidor
- `contaSemEmpresaAtiva` (5 testes): superadmin sem empresas=false, usuário sem ativa=true, com ativa=false, só inativas=true
- Renderização estática `LoginForm` (3 testes): `configured={true}`, `{false}`, `{null}` — contém textos esperados, não contém proibidos ("Nexo", "Supabase", "RLS", "company_id", "Sandbox", "Dados de exemplo"); com `false` contém aviso e campos `disabled`
- Conferência `login.tsx` (2 testes): `useSession(` antes do primeiro `return`; só desestrutura o que usa
- Conferência `__root.tsx` (2 testes): trata `/login` fora da casca; ainda contém as 6 strings do demoSectors
- Conferência `LoginForm.tsx` e `loginMessages.ts` (12 testes): sem `useSession`, `localStorage`, `sessionStorage`, `VITE_`, `data.error`, `console.log`
- `AuthLoginPanel.tsx` não existe (1 teste): `fs.existsSync` retorna false
- `loginMessages.ts` é puro (8 testes): sem React, fetch, storage, VITE_, setInterval, parseFloat, toFixed

### 7. `package.json` (MODIFICADO)
Adicionada linha: `"test:login": "vitest run tests/login.test.tsx"`

---

## Verificado

| Comando | Status | Saída |
|---------|--------|-------|
| `npm run lint` | ✅ PASS | 0 erros TypeScript |
| `npm run build` | ✅ PASS | Build bem-sucedido (17.70s) |
| `npm run test:login` | ✅ PASS | 55/55 testes |
| `npm run test:demo` | ✅ PASS | 34/34 testes |
| `npm run test:access` | ✅ PASS | 72/72 testes |
| `npm run test:demo-session` | ✅ PASS | 43/43 testes |
| `npm run test:demo-d4` | ✅ PASS | 34/34 testes |
| `npm run test:demo-d41` | ✅ PASS | 26/26 testes |
| `npm run test:topbar` | ✅ PASS | 16/16 testes |
| `npm run test:sidebar-footer` | ✅ PASS | 19/19 testes |
| `npm run test:nav-order` | ✅ PASS | 8/8 testes |
| `npm run test:company-selector` | ✅ PASS | 9/9 testes |
| `npm run test:modules` | ✅ PASS | 16/16 testes |
| `npm run test:verticals` | ✅ PASS | 11/11 testes (tsx) |
| `npm run test:ui-base` | ✅ PASS | 154/154 testes |
| `npm run test:f3` | ✅ PASS | 21/21 testes (tsx) |
| `npm run test:f6` | ✅ PASS | 24/24 testes (tsx) |
| `npm run test:stock` | ✅ PASS | 18/18 testes (tsx) |
| `npm run test:help` | ✅ PASS | 6/6 testes (tsx) |
| `npm run test:catalog` | ✅ PASS | 16/16 testes (tsx) |
| `npm run test:accounts` | ✅ PASS | 14/14 testes (tsx) |
| `npm run test:f10` | ✅ PASS | 12/12 testes (tsx) |
| `grep -rn "Supabase\|SUPABASE_\|Sandbox\|Nexo" src/components/login src/app/loginMessages.ts` | ✅ VAZIO | Nenhum resultado (nenhuma palavra proibida) |

---

## Não verificado

- Testes no navegador (não executados — regra do projeto)

---

## Lista completa de arquivos no `git status`

```
Modified:   package.json
Deleted:    src/components/AuthLoginPanel.tsx
Modified:   src/routes/__root.tsx
Modified:   src/routes/login.tsx
Untracked:  src/app/loginMessages.ts
Untracked:  src/components/login/LoginForm.tsx
Untracked:  tests/login.test.tsx
Untracked:  RELATORIO_ETAPA_4.md
```

---

## Comandos para a Emylle commitar e fazer push

```bash
git add package.json src/routes/__root.tsx src/routes/login.tsx src/components/login/LoginForm.tsx src/app/loginMessages.ts src/components/AuthLoginPanel.tsx tests/login.test.tsx RELATORIO_ETAPA_4.md
git commit -m "Etapa 4: login novo em tela cheia"
git push
```

---

## Dúvidas ou desvios do pedido

Nenhum. Toda a implementação seguiu exatamente as especificações da Etapa 4.
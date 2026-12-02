# PROMPT_CONTINUACAO_v13.md — Próxima etapa após Leads da Demonstração

**Contexto:** Etapa v13 concluída — botão "Quero isso no meu negócio" no resultado do diagnóstico, formulário de lead, salvamento no banco, painel admin para a dona ver e chamar no WhatsApp.

---

## 📂 Arquivos criados/modificados nesta etapa

### Novos:
- `supabase/migrations/030_platform_leads.sql`
- `server/platformLeads.ts`
- `src/demo/leadCapture.ts`
- `src/demo/LeadForm.tsx`
- `tests/platformLeads.test.ts`

### Modificados:
- `server.ts` (rotas `/api/public/demo-lead`, `/api/platform/demo-leads*`)
- `src/demo/ResultadoDiagnostico.tsx` (botão + import LeadForm)
- `src/components/CentralAdminPanel.tsx` (aba "Interessados da demonstração")
- `package.json` (script `test:leads`)

---

## ✅ Comandos de verificação já rodados (resultados reais)

```powershell
npm run build           # ✅ Sucesso 11.15s
npm run test:leads      # ✅ 77/77 passados
npm run test:quiz       # ✅ 54/54 passados
npm run test:demo       # ✅ 34/34 passados
npm run test:client-ip  # ✅ 19/19 passados
npm run test:modules-guard # ✅ 20/20 passados
```

**Nenhuma chave privada com prefixo VITE_** — confirmado por `grep -r VITE_ src/`.

**Todas as rotas públicas têm rate limiter** — confirmado por leitura de `server.ts`.

---

## ⚠️ AÇÃO OBRIGATÓRIA ANTES DO GIT PUSH

> **Rode o arquivo `supabase/migrations/030_platform_leads.sql` no SQL Editor do Supabase ANTES do git push.**

### Passo a passo:
1. Abra o painel do Supabase (https://supabase.com/dashboard)
2. Selecione o projeto do Nech Flow
3. No menu lateral: **SQL Editor** → **New query**
4. Cole todo o conteúdo de `supabase/migrations/030_platform_leads.sql`
5. Clique **Run** (Ctrl+Enter)
6. Confirme que a tabela `public.platform_leads` foi criada (pode verificar em Table Editor)

> **Por que antes do push?** O deploy na Railway roda automaticamente no git push. Se a migration não existir no banco, as rotas `/api/platform/demo-leads*` vão falhar com erro 500.

---

## 📋 Comandos finais para o PowerShell (execute na raiz do projeto)

```powershell
# 1. Build final (já testado, mas roda de novo para garantir)
npm run build

# 2. Todos os testes da etapa
npm run test:leads
npm run test:quiz
npm run test:demo
npm run test:client-ip
npm run test:modules-guard

# 3. Git add, commit, push
git add -A
git commit -m "Leads: Quero isso no meu negocio"
git push
```

---

## 🎯 Próxima etapa sugerida (v14)

Tema: **Onboarding guiado pós-demo** — quando o lead vira "contacted" no painel, a dona pode enviar link de onboarding para a empresa criar a conta real (escolher plano, configurar módulos, conectar WhatsApp).

Arquivos base para começar:
- `server/tenantRepository.ts` → `createCompanyWithDefaultAgent()` (já existe)
- `src/routes/login.tsx` → fluxo de cadastro
- `src/components/CentralAdminPanel.tsx` → aba "Empresas" já tem criação

---

## 🔑 Lembretes de regras obrigatórias (para próxima etapa)

- ❌ NÃO rode `git add/commit/push` nem instale pacotes (a dona faz)
- ❌ NÃO faça lint, formatação ou refatoração cosmética
- ❌ NUNCA use prefixo `VITE_` em chaves privadas
- ✅ WhatsApp só por **CLIQUE do usuário** (`window.open('https://wa.me/...', '_blank')`)
- ❌ NÃO implemente comissões (descartado)
- ❌ Não mexa em `moduleGuard`, `widgetSecurity`, `SessionProvider`, `quizDiagnostico.ts` (lógica pura)
- ✅ Diga o que foi **VERIFICADO** (comando + resultado real) e o que **NÃO foi**
- ✅ Os 54 testes de `tests/quizDiagnostico.test.ts` devem continuar passando
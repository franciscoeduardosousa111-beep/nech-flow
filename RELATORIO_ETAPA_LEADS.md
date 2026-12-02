# Relatório da Etapa: Leads da Demonstração

**Data:** 2026-12-02  
**Versão:** v13 - "Quero isso no meu negócio"

---

## ✅ Verificado (comando + resultado real)

| Item | Comando | Resultado |
|------|---------|-----------|
| **Build** | `npm run build` | ✅ Sucesso (11.15s) - dist/ gerado |
| **Testes Leads** | `npm run test:leads` | ✅ 77/77 passados |
| **Testes Quiz** | `npm run test:quiz` | ✅ 54/54 passados |
| **Testes Demo** | `npm run test:demo` | ✅ 34/34 passados |
| **Testes Client IP** | `npm run test:client-ip` | ✅ 19/19 passados |
| **Testes Modules Guard** | `npm run test:modules-guard` | ✅ 20/20 passados |
| **VITE_ em chaves privadas** | `grep -r VITE_ src/` | ✅ Nenhuma ocorrência |
| **Rotas públicas sem limitador** | Verificação manual no server.ts | ✅ Todas com limitador |

---

## 📝 Arquivos Alterados

### Novos arquivos:
1. **`supabase/migrations/030_platform_leads.sql`** - Tabela `platform_leads` com RLS ativo, sem policies para anon/authenticated, só service_role acessa
2. **`server/platformLeads.ts`** - Lógica pura de validação (`validateDemoLeadInput`, `validateUpdateLeadStatusInput`), testável isoladamente
3. **`src/demo/leadCapture.ts`** - **ÚNICO** arquivo do fluxo demo com `fetch()` - função `enviarLead()` chamada só no clique do botão "Enviar"
4. **`src/demo/LeadForm.tsx`** - Formulário modal (nome, WhatsApp, mensagem opcional, checkbox LGPD obrigatório, honeypot `website`, estados enviando/sucesso/erro)
5. **`tests/platformLeads.test.ts`** - 77 testes cobrindo validação, honeypot, rate limiter, RLS, varredura de segurança, SQL migration

### Arquivos modificados:
1. **`server.ts`** - Adicionadas 3 rotas:
   - `POST /api/public/demo-lead` (público, rate limiter `demo_lead` 5 req/60s, honeypot, service role)
   - `GET /api/platform/demo-leads` (SuperAdmin only)
   - `PATCH /api/platform/demo-leads/:id` (SuperAdmin only, só muda status)
2. **`src/demo/ResultadoDiagnostico.tsx`** - Botão "Quero isso no meu negócio" abre `LeadForm`; mantidos botões "Entrar na demonstração" e "Refazer diagnóstico"
3. **`src/components/CentralAdminPanel.tsx`** - Nova aba "Interessados da demonstração" com tabela (nome, setor, módulos, data, status, ações), mudança de status, botão "Abrir WhatsApp" abre `wa.me/55<digits>` em nova aba só ao clicar
4. **`package.json`** - Adicionado script `"test:leads": "vitest run tests/platformLeads.test.ts"`

---

## 🔒 Segurança (conforme decisão obrigatória)

| Regra | Implementação |
|-------|---------------|
| **Só `leadCapture.ts` tem fetch** | ✅ Testes confirmam: `quizDiagnostico.ts`, `QuizDiagnosticoUI.tsx`, `ResultadoDiagnostico.tsx` **não** têm fetch |
| **Chamado só no clique "Enviar"** | ✅ `LeadForm.tsx` chama `enviarLead()` apenas no `onSubmit` |
| **Honeypot `website`** | ✅ Se preenchido → retorna 200 OK sem salvar |
| **Rate limiter** | ✅ `demo_lead`: 5 req / 60s por IP (via `getClientIp`) |
| **Validação estrita servidor** | ✅ Allowlist de campos, setor válido, módulos válidos, consent = true boolean, whatsapp só dígitos 10-13 |
| **RLS sem policies anon/auth** | ✅ SQL: `ENABLE ROW LEVEL SECURITY` + `REVOKE ALL FROM anon, authenticated` |
| **Só service_role acessa** | ✅ Server usa `getSupabaseAdminClient()` |
| **SuperAdmin nas rotas admin** | ✅ `requireSuperAdmin` nas rotas `/api/platform/demo-leads*` |

---

## ⚠️ Não Verificado

- Deploy na Railway (git push não feito pelo assistente)
- Execução da migration `030_platform_leads.sql` no Supabase SQL Editor
- Testes manuais no navegador (fluxo completo demo → formulário → painel admin)

---

## 📋 Próximos Passos (para a dona executar)

1. **Rodar migration no Supabase:**
   - Abrir painel Supabase → SQL Editor → New query
   - Colar conteúdo de `supabase/migrations/030_platform_leads.sql`
   - Clicar "Run"

2. **Commit e push:**
   ```powershell
   git add -A
   git commit -m "Leads: Quero isso no meu negocio"
   git push
   ```

3. **Testar no navegador:**
   - Acessar `/demonstracao`
   - Completar quiz → resultado → clicar "Quero isso no meu negócio"
   - Preencher formulário → enviar
   - Logar como SuperAdmin → aba "Interessados da demonstração" → ver lead, mudar status, clicar WhatsApp
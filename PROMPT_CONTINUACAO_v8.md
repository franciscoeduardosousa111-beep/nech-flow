# PROMPT_CONTINUACAO_v8.md — Estado do Projeto e Próxima Etapa

> Cole este prompt em outra IA para continuar o trabalho. O projeto está no estado **após Fase 3.1**.

---

## 📍 Onde Paramos

**Branch:** `main`  
**Último commit:** `0c30f3c F3 demom` (Fase 3 demo)  
**Status:** Fase 3.1 concluída — correções nos itens de Clientes, textos do Kanban e novos testes.

### Arquivos alterados na Fase 3.1
- `src/demo/demoSectors.ts` — `buildItensClientes`: só orçamentos usa nome customizado da aba
- `src/demo/modulePreviewData.ts` — `buildVendaCards`: títulos neutros sem flexão de gênero
- `tests/demoClientesItens.test.ts` — **NOVO** — 13 testes protegendo as duas correções
- `package.json` — adicionado script `test:demo-clientes`

---

## 🧪 Como Validar (PowerShell no VS Code)

```powershell
git status
npm run lint
npm run build
npm run test:demo
npm run test:demo-previews
npm run test:demo-clientes   # NOVO — 13 testes Fase 3.1
npm run test:demo-data
npm run test:modules
npm run test:modules-guard
npm run test:verticals       # teste 9 falha (conhecido, não relacionado)
```

### Commit e Push (quando a Emylle aprovar)
```powershell
git add -A
git commit -m "F3.1 correcoes demo"
git push
```

---

## ⚙️ Regras do Projeto (Obrigatórias)

1. **Sem .zip** — edite direto no repositório
2. **Relatório + Prompt de continuação** ao final de **cada fase**
3. **Sem git add/commit/push** — a Emylle faz no VS Code
4. **Uma fase por vez** — não antecipe a próxima
5. **Não instale pacotes** sem perguntar
6. **Não mexa em:**
   - `server.ts` (exceto rate limiter na próxima fase)
   - `server/moduleGuard.ts` (guard de módulos é aqui, **não** em `src/lib`)
   - Migrations, Supabase, banco de dados
7. **Não enfraqueça testes** existentes nem a regra "sem R$ no código-fonte"
8. **Kanban mobile** com `overflow-x-auto` — já testado e aprovado pela Emylle

---

## 📋 Estado Atual dos Módulos e Rotas (Conferido no Código)

### Módulos por Setor (de `src/config/verticals.ts`)
| Setor | Clientes | Agenda | Vendas | Mensagens | Financeiro | IA |
|-------|----------|--------|--------|-----------|------------|-----|
| Odontologia | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Medicina | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Veterinária | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Fisioterapia | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Psicologia | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Estética | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Restaurante | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Padaria | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Loja | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ |
| Serviços | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

### Rotas de Empresa (precisam de `companyId` e passam pelo `moduleGuard`)
- `/empresa/:companyId/clientes/*` → módulo **clientes**
- `/empresa/:companyId/agenda/*` → módulo **agenda**
- `/empresa/:companyId/vendas/*` → módulo **vendas**
- `/empresa/:companyId/mensagens/*` → módulo **mensagens**
- `/empresa/:companyId/financeiro/*` → módulo **financeiro**
- `/empresa/:companyId/ia/*` → módulo **ia** ⚠️ **sem regra no moduleGuard** (pendência)

### Rotas Livres (não checam módulos)
- `/empresa/:companyId/indicadores`
- `/empresa/:companyId/ajustes`
- `/empresa/:companyId/equipe`
- `/empresa/:companyId/contas`
- `/empresa/:companyId/catalogo`
- `/empresa/:companyId/tabelas`
- `/empresa/:companyId/questionarios`
- `/empresa/:companyId/robô` (webhooks do robô)

---

## 🔧 Próxima Etapa: Fase 3.2 — Rate Limiter + Fase 4 (Robô de Demonstração)

### 1. Corrigir Rate Limiter em `server.ts`
**Problema:** `createRateLimiter` usa `X-Forwarded-For` **antes** de `req.ip`.  
**Correção:** Inverter a ordem — priorizar `req.ip` (IP real do cliente atrás de proxy confiável), cair para `X-Forwarded-For` só se necessário.

**Arquivo:** `server.ts` (função `createRateLimiter`)

### 2. Fase 4 — Robô de Demonstração
**Objetivo:** Robô de demonstração com:
- Limites no servidor (rate limiting por IP/sessão)
- Teto global diário de requisições
- **Sem gravar no banco** (memória/Redis temporário apenas)
- Integração com a página `/demonstracao` (botão "Testar robô")

**Arquivos a criar/modificar:**
- `server.ts` — endpoints do robô + rate limiter corrigido
- `src/routes/demonstracao.tsx` — botão/integração do robô
- Possível: `src/demo/robotDemo.ts` — lógica pura do robô (sem I/O)

---

## ⚠️ Pendências Menores (Não Bloqueiam)

| Item | Local | Status |
|------|-------|--------|
| `aria-labelledby` aponta para id inexistente | `src/routes/demonstracao.tsx` | Pendente |
| Mapa de ícones duplicado | `src/demo/demoSectors.ts` + outro local | Pendente |
| `validateSearch` não valida o setor | `src/routes/demonstracao.tsx` | Pendente |
| Módulo IA sem regra no `moduleGuard` | `server/moduleGuard.ts` | Pendente |
| `noindex` em páginas de demonstração | `index.html` ou meta tags | Pendente |

---

## 🧠 Memórias Relevantes (Projeto)

- **Vertical/Setor:** 10 verticais em `src/config/verticals.ts` (chaves = `CompanyVertical`)
- **Módulos:** 6 módulos (`clientes`, `agenda`, `vendas`, `mensagens`, `financeiro`, `ia`)
- **Rótulos por vertical:** `v.rotulos.{cliente, agendamento, profissional, venda, ...}`
- **Abas da ficha:** `v.abasFicha` + `v.nomesAbas` (customizáveis por setor)
- **Demo pura:** `src/demo/*` — sem React, sem rede, sem storage, deriva tudo de `verticals.ts`
- **Testes demo:** `test:demo`, `test:demo-previews`, `test:demo-clientes`, `test:demo-data`

---

## 📌 Lembrete para a Próxima IA

> **Leia os arquivos antes de editar.** O código vale mais que este prompt.  
> **Confira caminhos reais:** guard de módulos é `server/moduleGuard.ts`, não `src/lib`.  
> **Não cite rotas não verificadas** no código.  
> **Uma fase por vez.** Fase 3.2 = rate limiter. Fase 4 = robô.  
> **Relatório e prompt de continuação ao final.**

---

**Boa continuação!** 🚀
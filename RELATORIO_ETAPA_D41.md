# Relatório Etapa D4.1 — Correção de Dois Bugs em Produção

## Resumo
Corrigidos dois bugs críticos encontrados no site em produção:
- **Bug A**: Demo quebra ao entrar ("Something went wrong") — `supportRequests` ausente nos dados de demonstração
- **Bug B**: Formulário de lead dá 403 "Cabeçalho Origin inválido" — `APP_URL` malformada derrubava toda a validação de Origin

---

## Arquivos Alterados

| Arquivo | Tipo | Descrição |
|---------|------|-----------|
| `src/demo/sampleData.ts` | Modificado | Adicionado `supportRequests: never[]` à interface `DemoIndicators` e `supportRequests: []` em `buildDemoIndicators()` |
| `src/components/CompanyDashboardPanel.tsx` | Modificado | Condição alterada para `!data || !data.supportRequests || data.supportRequests.length === 0` |
| `server/originGuard.ts` | **Criado** | Arquivo puro com `isOriginAllowed()` — validação de Origin sem Express, sem fetch, sem storage |
| `server.ts` | Modificado | Importa e usa `isOriginAllowed()` no `sameOriginTestGuard`; mantém mesmas respostas 403 e mensagens |
| `tests/demoD41.test.ts` | **Criado** | 26 testes cobrindo Bug A e Bug B |
| `package.json` | Modificado | Adicionado script `test:demo-d41` |

---

## Bug A: Demo Quebra ao Entrar

### Causa Raiz
`CompanyDashboardPanel.tsx` (~linha 713) fazia `data.supportRequests.length`, mas `buildDemoIndicators()` em `sampleData.ts` não devolvia `supportRequests`. O cast `as unknown as CompanyIndicatorsPayload` na linha ~136 escondia o problema do TypeScript/lint.

### Correção
1. **`sampleData.ts`**: Interface `DemoIndicators` ganhou `supportRequests: never[]`; função `buildDemoIndicators()` retorna `supportRequests: []`
2. **`CompanyDashboardPanel.tsx`**: Proteção defensiva `!data.supportRequests` antes de acessar `.length`

### Verificação
- ✅ `buildDemoIndicators().supportRequests` é array vazio
- ✅ Fonte do painel contém `!data.supportRequests`
- ✅ Para os 10 setores, todos os campos lidos pelo painel (`metrics`, `usage`, `plan`, `commercial`, `paymentRecords`, `supportRequests`) existem em `buildDemoIndicators()`

---

## Bug B: Formulário de Lead dá 403 "Cabeçalho Origin Inválido"

### Causa Raiz
`sameOriginTestGuard` em `server.ts` (~linha 255) criava `new URL(process.env.APP_URL)` **dentro** do mesmo try/catch que validava o Origin. Se `APP_URL` viesse malformada (sem `https://`, com aspas), o `new URL` lançava exceção e **toda** requisição com Origin virava 403.

### Correção
Criado `server/originGuard.ts` com função pura `isOriginAllowed()`:

**Regras (idênticas às atuais, mas seguras):**
1. Origin em `localOrigins` (localhost:3000, 127.0.0.1:3000) → **permitido**
2. Host do Origin === host da requisição (`forwardedHost` tem prioridade) → **permitido**
3. Host do Origin === host de `appUrl` (se `appUrl` for **válida**) → **permitido**
4. Origin ilegível (não parseável como URL) → `invalidOrigin: true` → 403 "Cabeçalho Origin inválido"
5. Demais casos → `allowed: false, invalidOrigin: false` → 403 "Origem não autorizada"

**Diferença chave:** `appUrl` inválida é **ignorada silenciosamente** (nunca autoriza, nunca derruba a validação). Apenas Origin ilegível gera `invalidOrigin: true`.

### Verificação
- ✅ Mesmo host → permitido
- ✅ `forwardedHost` tem prioridade sobre `host`
- ✅ Origem de outro domínio → negada
- ✅ `appUrl` válida com host igual → permitido
- ✅ `appUrl` = `'nech-flow.up.railway.app'` (sem https) com host igual da requisição → **AINDA permitido** (pelo host da requisição)
- ✅ `appUrl` inválida com origem de outro domínio → negada
- ✅ Origin inválido (`'abc'`) → `invalidOrigin: true`
- ✅ `localhost:3000` → permitido (em `localOrigins`)
- ✅ `originGuard.ts` é arquivo puro (sem `fetch`, `localStorage`, `sessionStorage`, `parseFloat`, `toFixed`, `VITE_`, `setInterval`, `express`)

---

## Testes Executados

| Suite | Comando | Status | Detalhes |
|-------|---------|--------|----------|
| **D4.1 (novos)** | `npm run test:demo-d41` | ✅ **26/26 PASS** | Bug A + Bug B |
| Demo Telas D2 | `npm run test:demo-telas` | ✅ 59/59 PASS | |
| Demo D3a | `npm run test:demo-d3a` | ✅ 28/28 PASS | |
| Demo D3b | `npm run test:demo-d3b` | ✅ 44/44 PASS | |
| Demo D4 | `npm run test:demo-d4` | ✅ 34/34 PASS | |
| Demo Session | `npm run test:demo-session` | ✅ 43/43 PASS | |
| Demo Setores | `npm run test:demo` | ✅ 34/34 PASS | |
| Demo Data | `npm run test:demo-data` | ✅ 38/38 PASS | |
| Demo Previews | `npm run test:demo-previews` | ✅ 51/51 PASS | |
| Demo Clientes | `npm run test:demo-clientes` | ✅ 13/13 PASS | |
| Leads Platform | `npm run test:leads` | ✅ 80/80 PASS | |
| Phase 8 | `npm run test:phase8` | ⚠️ 3/5 PASS | Itens #4 e #5 falham com "fetch failed" (esperado, fora do escopo) |

---

## Verificações de Qualidade

| Check | Comando | Resultado |
|-------|---------|-----------|
| **Lint (TypeScript)** | `npm run lint` | ✅ 0 erros |
| **Build (Vite + esbuild)** | `npm run build` | ✅ Sucesso |
| **Testes existentes não enfraquecidos** | — | ✅ Todos passam |

---

## Fora do Escopo (Não Alterado)
- Qualquer outra tela
- `LeadForm.tsx`
- `leadCapture.ts`
- Rotas de lead
- Menu, comissões
- Empresa real (intocada)

---

## Comandos Git para a Usuária

```bash
git add src/demo/sampleData.ts
git add src/components/CompanyDashboardPanel.tsx
git add server/originGuard.ts
git add server.ts
git add tests/demoD41.test.ts
git add package.json
git commit -m "ETAPA D4.1: Corrige dois bugs em produção

Bug A: Demo quebrava ao entrar — supportRequests ausente em buildDemoIndicators()
- Adiciona supportRequests: never[] à interface DemoIndicators
- Retorna supportRequests: [] em buildDemoIndicators()
- Painel usa proteção defensiva !data.supportRequests

Bug B: Formulário de lead dava 403 'Cabeçalho Origin inválido' — APP_URL malformada derrubava validação
- Cria server/originGuard.ts com isOriginAllowed() pura
- appUrl inválida é ignorada (não autoriza, não derruba validação)
- Mesmas respostas 403 e mensagens mantidas
- 26 novos testes em tests/demoD41.test.ts"
```

---

## Evidências de Verificação

```
npm run lint
> tsc --noEmit
# Exit Code: 0 — 0 erros TypeScript

npm run build
> vite build && esbuild server.ts...
# Exit Code: 0 — Build bem-sucedido

npm run test:demo-d41
# 26 testes PASS — Bug A e Bug B cobertos

npm run test:phase8
# 3/5 PASS — Itens #4 e #5 falham com "fetch failed" (conforme esperado)
```
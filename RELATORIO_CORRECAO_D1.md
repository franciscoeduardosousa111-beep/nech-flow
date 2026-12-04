# RELATÓRIO — Correção D1 (import faltando + teste f6 restaurado)

Data: 2026-12-04
Escopo: corrigir `getSupabaseAdminClient` não importado em `server.ts`, ajustar os tipos
de `platformLeads.ts`/teste, restaurar o rigor do teste 24 do `f6.test.ts`, e validar tudo.

> Observação: `check_match.js` e `check_match.cjs` NÃO foram recriados nem tocados (ficam para a dona apagar).

---

## Verificado

### Problema 1 — `getSupabaseAdminClient` não era importado em `server.ts`
- A função já era exportada em `server/supabaseClient.ts` (linha 40), mas `server.ts` só importava
  `getSupabaseStatus`. As rotas de lead (POST `/api/public/demo-lead`, GET e PATCH
  `/api/platform/demo-leads`) chamavam `getSupabaseAdminClient()` sem import.
- **Antes (baseline `npm run lint`)** — 7 erros, confirmando o diagnóstico:
  - `server.ts:1541 / 1569 / 1602` → `TS2304: Cannot find name 'getSupabaseAdminClient'`.
  - `server.ts:1601` → `TS2339: Property 'status' does not exist on type 'DemoLeadInput'`.
  - `server/platformLeads.ts:93` → `TS2352` (cast `{ ...obj } as DemoLeadInput`).
  - `server/platformLeads.ts:179` → `TS2739` (`UpdateLeadStatusInput` não cabe em `DemoLeadInput`).
  - `tests/platformLeads.test.ts:161` → `TS2339: Property 'status' does not exist on type 'DemoLeadInput'`.
- **Correções aplicadas:**
  1. `server.ts` linha 14: passou a importar também `getSupabaseAdminClient`.
  2. `server/platformLeads.ts`: `ValidationResult` virou genérico `ValidationResult<T = DemoLeadInput>`
     e `validateUpdateLeadStatusInput` agora retorna `ValidationResult<UpdateLeadStatusInput>`.
     Cast da linha 93 ajustado para `as unknown as DemoLeadInput`; cast da linha 179 removido
     (`{ status }` já satisfaz `UpdateLeadStatusInput`).
  3. `tests/platformLeads.test.ts` linha 161: **sem alteração necessária** — o erro era consequência
     do tipo de retorno; corrigido o tipo na origem, a verificação `result.sanitized?.status` continua
     valendo (nenhuma asserção foi enfraquecida).
  4. Novo teste de fonte em `tests/platformLeads.test.ts`: lê `server.ts` e confirma que
     `getSupabaseAdminClient` aparece numa **linha de import** de `./server/supabaseClient`
     (para o erro nunca mais passar despercebido).
- **Depois (`npm run lint`)** → 0 erros em todo o projeto (exit code 0).

### Problema 2 — teste f6 (teste 24) estava enfraquecido
- **Antes**, o teste 24 checava textos soltos do `AppLayout` e **não** garantia
  `isAuthenticatedWorkspace`; a regra anti-mock ignorava comentários e exigia a frase "de exemplo".
- **Restauração aplicada** (lendo `canReadFinance`/`buildNav` em `src/app/AppLayout.tsx`):
  - Prova que o bloco `canReadFinance` contém `isAuthenticatedWorkspace`, `company_admin`,
    `company_agent` e `superadmin_nech`, e que **não** contém `company_viewer`.
  - Prova que `'company_viewer'` não aparece em nenhum item do menu.
  - Prova que os itens **Financeiro** e **Estoque** do menu (empresa real) são condicionados a
    `canReadFinance` (regex sobre `temModulo(verticalData, 'financeiro') && (canReadFinance || show...Demo)`).
  - Regra anti-mock: proibição **absoluta** de `mock` e `Math.random` (conteúdo cru, sem remover
    comentários) em `FinancePanel.tsx` e `TransactionsTab.tsx`.
  - "Dados de exemplo" (capitalizado) continua proibido **apenas** no caminho de empresa real
    (`TransactionsTab.tsx` e `CashFlowTable.tsx`).
  - Para `FinancePanel.tsx`, o teste confirma que todo rótulo "de exemplo" aparece **dentro** do ramo
    `isDemoDiagnostico` (do comentário de início do ramo até o comentário `// O "hoje"`).
- Nada precisou ser afrouxado; nenhum "exemplo fora do ramo da demo" foi encontrado em `FinancePanel.tsx`.

---

## Não verificado

- Não rodei a suíte de testes inteira (só os comandos pedidos: `lint`, `test:leads`, `test:f6`, `build`, `test:demo-session`).
- Não subi servidor nem fiz teste de integração real salvando/listando lead no banco (Supabase).
- Não executei nenhum comando git (add/commit/push) — conforme pedido, ficam listados ao final para a Emylle.
- Não instalei pacotes nem refatorei/formattei nada fora do escopo acima.

---

## Arquivos alterados (4)
- `server.ts` — import de `getSupabaseAdminClient`.
- `server/platformLeads.ts` — `ValidationResult<T>` genérico + tipo de retorno + casts.
- `tests/platformLeads.test.ts` — novo teste de import (linha 161 não precisou de mudança).
- `tests/f6.test.ts` — teste 24 restaurado com rigor.

---

## Saída real dos comandos

### `npm run lint` (antes)
```
server.ts:1541:25 - error TS2304: Cannot find name 'getSupabaseAdminClient'.
server.ts:1569:25 - error TS2304: Cannot find name 'getSupabaseAdminClient'.
server.ts:1601:13 - error TS2339: Property 'status' does not exist on type 'DemoLeadInput'.
server.ts:1602:25 - error TS2304: Cannot find name 'getSupabaseAdminClient'.
server/platformLeads.ts:93:18 - error TS2352: Conversion of type '{ [x: string]: unknown; }' to type 'DemoLeadInput' may be a mistake...
server/platformLeads.ts:179:22 - error TS2739: Type 'UpdateLeadStatusInput' is missing the following properties from type 'DemoLeadInput': name, whatsapp, sector, consent
tests/platformLeads.test.ts:161:34 - error TS2339: Property 'status' does not exist on type 'DemoLeadInput'.

Found 7 errors in 3 files.
Exit Code: 2
```

### `npm run lint` (depois)
```
> nech-flow@0.0.0 lint
> tsc --noEmit
Exit Code: 0
```

### `npm run test:leads`
```
 ✓ tests/platformLeads.test.ts (80 tests) 22ms
   ✓ platformLeads - varredura de segurança no server.ts (10)
     ✓ getSupabaseAdminClient é IMPORTADO de ./server/supabaseClient (nunca mais passa sem import)
 Test Files  1 passed (1)
      Tests  80 passed (80)
Exit Code: 0
```

### `npm run test:f6`
```
✅ [PASS] 24. Tela: rota, menu só para quem lê, estados e textos — rota /financeiro, menu empresa real exige isAuthenticatedWorkspace + admin/agent/superadmin (sem viewer), estado vazio, mock/Math.random proibidos, exemplo só no ramo demo, script test:f6

Todos os testes da F6 passaram.
Exit Code: 0
```
(24 de 24 testes passaram.)

### `npm run build`
```
vite v6.4.6 building for production...
✓ 2310 modules transformed.
dist/index.html                     1.36 kB │ gzip:   0.63 kB
dist/assets/index-C_LtkWUS.css     61.21 kB │ gzip:  11.35 kB
dist/assets/index-CQeCl4E6.js   1,137.35 kB │ gzip: 312.72 kB
✓ built in 10.03s
  dist\server.cjs      511.4kb
  dist\server.cjs.map  996.2kb
Done in 171ms
Exit Code: 0
```
(Único aviso: chunk JS > 500 kB — apenas informativo, build concluiu sem erro.)

### `npm run test:demo-session`
```
 ✓ tests/demoSession.test.ts (43 tests) 14ms
 Test Files  1 passed (1)
      Tests  43 passed (43)
Exit Code: 0
```

---

## Comandos git para a Emylle executar (eu NÃO executei)
```bash
git status
git diff
git add server.ts server/platformLeads.ts tests/platformLeads.test.ts tests/f6.test.ts RELATORIO_CORRECAO_D1.md
git commit -m "Corrige import getSupabaseAdminClient e restaura rigor do teste f6"
git push
```
> Os arquivos `check_match.js` e `check_match.cjs` ficam fora do commit — a dona vai apagá-los.
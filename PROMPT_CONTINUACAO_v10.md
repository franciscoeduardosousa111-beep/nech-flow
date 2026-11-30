# PROMPT_CONTINUACAO_v10.md — Estado após Etapa V3

## O que foi feito (Etapa V3 concluída)

1. **railway.json** criado na raiz com configuração mínima para deploy na Railway:
   - Builder: NIXPACKS
   - Build command: `npm run build`
   - Start command: `npm start`
   - Restart policy: ON_FAILURE, max 3 retries

2. **server.ts** — Rota `/api/health` reescrita para atender Railway:
   - Rate limiter `health` (60 req / 60 s) usando `createRateLimiter` existente
   - **Sem** `sameOriginTestGuard` (funciona sem header Origin)
   - Resposta JSON: `{ "status": "ok", "ip": "<IP do visitante via getClientIp>" }`
   - Reutiliza `getClientIp` de `server/clientIp.ts` (caminho testado na V1)

3. **package.json** — Adicionado `"engines": { "node": ">=20" }`

4. **Verificações de infra** — Confirmado que já estavam corretos (não precisaram de edição):
   - `app.listen` usa `process.env.PORT` (fallback 3000)
   - Host bind em `'0.0.0.0'` (aceita conexões externas do container)
   - `express.static` resolve `path.join(process.cwd(), 'dist')` — compatível com `node dist/server.cjs` da raiz

5. **Build e testes** — Todos passando:
   - `npm run build` ✅
   - `test:client-ip` (19) ✅
   - `test:modules-guard` (20) ✅
   - `test:modules` (16) ✅
   - `test:f3` (21) ✅
   - `test:demo` (34) ✅
   - `test:demo-data` (38) ✅
   - `test:demo-previews` (51) ✅
   - `test:demo-clientes` (13) ✅

---

## O que falta (próximos passos)

### 1. Deploy na Railway (guiado pelo arquiteto)
- Configurar variáveis de ambiente no painel da Railway (ver seção "VARIÁVEIS DE AMBIENTE PARA A RAILWAY" no `RELATORIO_ETAPA_V3.md`)
- **Importante:** Definir `TRUSTED_PROXY_HOPS=1` e `NODE_ENV=production`
- Fazer o deploy e validar:
  - Raiz carrega o `index.html`
  - `GET /api/health` responde `{ "status": "ok", "ip": "..." }`
  - Rate limiter `health` funciona (60 req/min)

### 2. Fase 4 do robô de demonstração
- Continuação do trabalho na página `/demonstracao` (widget, setores, prévias, clientes/itens)
- Esta etapa é independente do deploy

---

## Etapa V2 (limite compartilhado no banco) — ADIADA

**Motivo:** A Railway roda um contêiner Node.js **sempre ligado** (não é serverless como a Vercel). Consequências:
- A memória do processo persiste entre requisições
- O rate limiter **em memória** (já implementado na V1 e usado em `createRateLimiter`) funciona corretamente sem necessidade de store compartilhado (Redis/Postgres)
- A Etapa V2 (implementar limite compartilhado no banco) foi adiada porque não há necessidade técnica no momento

> Esta decisão está registrada no `RELATORIO_ETAPA_V3.md` e no contexto do projeto.
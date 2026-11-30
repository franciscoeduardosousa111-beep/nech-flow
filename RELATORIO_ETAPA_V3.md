# Relatório Etapa V3 — Preparar o Nech Flow para deploy na Railway

## Arquivos alterados

### 1. `railway.json` (criado)
**Motivo:** Arquivo de configuração mínimo para deploy na Railway, conforme especificação. Define builder NIXPACKS, comando de build `npm run build`, comando de start `npm start`, e política de restart em falha (máx 3 tentativas).

### 2. `server.ts` (modificado)
**Motivo:** Substituição da rota `/api/health` existente para atender aos requisitos da etapa:
- Removida lógica condicional baseada em `isSandboxDisabled()` e resposta verbosa com dados de banco/IA
- Adicionado rate limiter `healthRateLimiter` usando `createRateLimiter` já existente (nome 'health', limite 60 req, janela 60000 ms)
- Rota agora **não usa** `sameOriginTestGuard` (funciona sem header Origin)
- Resposta JSON simplificada: `{ "status": "ok", "ip": <resultado de getClientIp(req)> }`
- Reutiliza `getClientIp` importado de `server/clientIp.ts` com os mesmos parâmetros dos outros limitadores

### 3. `package.json` (modificado)
**Motivo:** Adicionado campo `engines` com `"node": ">=20"` conforme exigido para Railway.

---

## Verificado

| Item | Status | Observação |
|------|--------|------------|
| Build (`npm run build`) | ✅ Passou | Vite + esbuild geraram `dist/` e `dist/server.cjs` sem erros |
| Testes `test:client-ip` (19 testes) | ✅ Passou | Todos os 19 testes de IP passando |
| Testes `test:modules-guard` (20 testes) | ✅ Passou | |
| Testes `test:modules` (16 testes) | ✅ Passou | |
| Testes `test:f3` (21 testes) | ✅ Passou | |
| Testes `test:demo` (34 testes) | ✅ Passou | |
| Testes `test:demo-data` (38 testes) | ✅ Passou | |
| Testes `test:demo-previews` (51 testes) | ✅ Passou | |
| Testes `test:demo-clientes` (13 testes) | ✅ Passou | |
| Porta usa `process.env.PORT` | ✅ Já estava correto | `const PORT = Number(process.env.PORT) \|\| 3000` |
| Host não fixa em localhost/127.0.0.1 | ✅ Já estava correto | `app.listen(PORT, '0.0.0.0', ...)` |
| Caminho do dist resolve corretamente | ✅ Já estava correto | `path.join(process.cwd(), 'dist')` |
| railway.json criado com scripts corretos | ✅ Confirmado | `buildCommand: "npm run build"`, `startCommand: "npm start"` |
| engines.node >=20 adicionado | ✅ Confirmado | |

---

## Não verificado

| Item | Motivo |
|------|--------|
| Teste local de produção (PORT=8080 + `node dist/server.cjs`) | Ambiente de execução não permitiu rodar servidor em background e fazer curl na mesma sessão de forma não-interativa. **Instruções para a Emylle testar localmente estão no final deste relatório.** |
| Deploy real na Railway | Fora do escopo desta etapa (será guiado pelo arquiteto) |

---

## Resultado real dos comandos rodados

```
npm run build
> nech-flow@0.0.0 build
> vite build && esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs
✓ built in 10.19s

npm run test:client-ip
✓ 19 passed

npm run test:modules-guard
✓ 20 passed

npm run test:modules
✓ 16 passed

npm run test:f3
✓ 21 passed (Todos os testes da F3 passaram.)

npm run test:demo
✓ 34 passed

npm run test:demo-data
✓ 38 passed

npm run test:demo-previews
✓ 51 passed

npm run test:demo-clientes
✓ 13 passed
```

---

## VARIÁVEIS DE AMBIENTE PARA A RAILWAY

### (a) Usadas no BUILD (prefixo VITE_)
*nenhuma variável VITE_* encontrada no código do servidor ou build — o front-end não injeta variáveis de build via Vite no momento.

### (b) Usadas só em RUNTIME

| Variável | Descrição |
|----------|-----------|
| `PORT` | Porta onde o servidor Express deve escutar. **Definida automaticamente pela Railway.** |
| `NODE_ENV=production` | Ativa modo produção: serve arquivos estáticos de `dist/` e fallback para `index.html`. |
| `TRUSTED_PROXY_HOPS=1` | **Obrigatório na Railway.** Na Railway o IP real do visitante chega pelo proxy da plataforma (X-Forwarded-For). Esta variável ativa o caminho seguro já testado na Etapa V1: quando > 0, o `getClientIp` usa `req.ip` (Express trust proxy) em vez de `remoteAddress`. Sem isso, o rate limiter e logs veriam o IP do proxy da Railway, não do visitante. |
| `GEMINI_API_KEY` | Chave da API Google Gemini para funcionalidades de IA. |
| `APP_URL` | URL pública da aplicação (usada para validação de Origin em rotas de teste e callbacks). |
| `SUPABASE_URL` | URL do projeto Supabase (opcional — se não configurado, rotas de sandbox ficam disponíveis). |
| `SUPABASE_ANON_KEY` | Chave anônima do Supabase. |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave de service role do Supabase (apenas servidor). |
| `NECH_ENCRYPTION_KEY` | Chave de 32+ caracteres para criptografia de segredos (webhooks, tokens de canal) em repouso. |

> **NUNCA escreva valores reais ou segredos no relatório — apenas nomes e descrições.**

---

## Instruções do teste local para a Emylle (PowerShell do VS Code)

```powershell
# 1. Build
npm run build

# 2. Iniciar servidor na porta 8080
$env:PORT="8080"; node dist/server.cjs

# 3. Em outro terminal (ou aba), testar:
#    - Página principal: http://localhost:8080
#    - Health check:   http://localhost:8080/api/health
#    Resposta esperada do health: {"status":"ok","ip":"::1"} (ou seu IP local)

# 4. Para parar o servidor: Ctrl+C
```
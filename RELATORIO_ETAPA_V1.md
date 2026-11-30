# Relatório Etapa V1 — IP do visitante no rate limiter

## Arquivos alterados

| Arquivo | Motivo |
|---------|--------|
| `server/clientIp.ts` (novo) | Função pura `getClientIp()` que extrai o IP do cliente de forma segura, seguindo as regras: na Vercel usa `x-vercel-forwarded-for` → `x-forwarded-for` → `remoteAddress`; fora da Vercel ignora cabeçalhos de proxy a menos que `TRUSTED_PROXY_HOPS > 0`, usando `req.ip` (Express trust proxy); normaliza IPv4-mapeado-em-IPv6; valida com `net.isIP`; devolve `'unknown'` se nada válido. |
| `server.ts` | Importa `getClientIp` e refatora `createRateLimiter` para chamar a nova função em vez de ler `x-forwarded-for` diretamente. Mantém `app.set('trust proxy', 1)` (justificativa abaixo). Os 6 limitadores continuam com mesmos nomes e limites: `ai` (20), `webhook` (10), `config` (15), `auth` (15), `widget_ip` (30), `lead_move` (60 por 60_000 ms). |
| `.env.example` | Documenta a nova variável `TRUSTED_PROXY_HOPS` com comentário explicativo (sem valor secreto). |
| `tests/clientIp.test.ts` (novo) | 19 testes cobrindo: (a) fora da Vercel ignora X-Forwarded-For inventado; (b) na Vercel usa x-vercel-forwarded-for com fallback; (c) valores inválidos ignorados; (d) IPv6 e IPv4-mapeado normalizados; (e) trustedProxyHops > 0 usa reqIp; (f) header repetido (array) não quebra; (g) sem nada devolve 'unknown'. |
| `package.json` | Adiciona script `"test:client-ip": "vitest run tests/clientIp.test.ts"`. |

## Por que `app.set('trust proxy', 1)` **não foi alterada**

A linha continua necessária porque:
1. O Express usa `trust proxy` para calcular `req.ip` corretamente quando há proxy(s) confiável(is).
2. Nossa nova lógica só usa `req.ip` quando `TRUSTED_PROXY_HOPS > 0` (variável de ambiente), ou seja, quando o operador **configurou explicitamente** que há proxy(s) confiável(is).
3. Com `trust proxy = 1`, o Express considera o primeiro hop (o proxy imediatamente à frente) como confiável para popular `req.ip`. Se o operador definir `TRUSTED_PROXY_HOPS=1` (ou mais), o `req.ip` virá correto.
4. Se a linha fosse removida ou alterada, `req.ip` seria `::ffff:127.0.0.1` (o IP do proxy local) mesmo com `TRUSTED_PROXY_HOPS > 0`, quebrando a funcionalidade intencional.
5. Portanto, a linha permanece como estava; a segurança vem da **nova regra** que só consulta `req.ip` quando `TRUSTED_PROXY_HOPS > 0`.

## Resultados dos comandos

| Comando | Resultado |
|---------|-----------|
| `npm run lint` | ✅ Passou (TypeScript sem erros) |
| `npm run build` | ✅ Passou (Vite + esbuild) |
| `npm run test:client-ip` | ✅ 19/19 testes passaram |
| `npm run test:modules-guard` | ✅ 20/20 testes passaram |
| `npm run test:modules` | ✅ 16/16 testes passaram |
| `npm run test:f3` | ✅ 21/21 testes passaram |
| `npm run test:demo` | ✅ 34/34 testes passaram |
| `npm run test:demo-data` | ✅ 38/38 testes passaram |
| `npm run test:demo-previews` | ✅ 51/51 testes passaram |
| `npm run test:demo-clientes` | ✅ 13/13 testes passaram |
| `npm run test:verticals` | ⚠️ 10/11 testes passaram (teste 9 já falha, é conhecido) |

## Verificado

- ✅ Nova função `getClientIp` implementada e testada unitariamente (19 testes)
- ✅ `createRateLimiter` refatorado para usar `getClientIp`
- ✅ 6 limitadores mantêm nomes, janelas, limites, mensagens, status 429 e header `Retry-After`
- ✅ Ordem dos middlewares inalterada
- ✅ Nenhuma rota foi modificada
- ✅ `app.set('trust proxy', 1)` mantida com justificativa
- ✅ Variável `TRUSTED_PROXY_HOPS` documentada em `.env.example`
- ✅ Varredura no `server/clientIp.ts`: sem `fetch(`, `localStorage`, `sessionStorage`, `/api/`, `setInterval`
- ✅ Teste de código: `server.ts` importa `getClientIp`; trecho de `createRateLimiter` não contém mais `headers['x-forwarded-for']`

## NÃO verificado

- ❌ Funcionamento real na Vercel (não foi feito deploy real)
- ❌ Tráfego real com proxies variados (só testes unitários)
- ❌ Integração end-to-end com o servidor rodando (teste 5 de phase10 precisa do servidor `npm run dev`)

## Outros usos de IP do cliente encontrados (passo 3)

**Nenhum.** A busca por `req.ip`, `x-forwarded-for`, `x-real-ip`, `remoteAddress` em `server.ts` e em todo o diretório `server/` não retornou **nenhuma ocorrência** além da que foi corrigida em `createRateLimiter` (linhas 311-313 do server.ts original). O arquivo `server/widgetSecurity.ts` usa apenas cabeçalhos `Origin`/`Referer` para validação de CORS/origem do widget, não IP do cliente.
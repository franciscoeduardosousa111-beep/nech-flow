# PROMPT_CONTINUACAO_v9.md — Estado do projeto após Etapa V1

## Resumo da Etapa V1 (concluída)

**Objetivo:** Corrigir a obtenção do IP do cliente no rate limiter para não confiar cegamente no `X-Forwarded-For`.

**O que foi feito:**
1. Criado `server/clientIp.ts` com função pura `getClientIp(input)`:
   - Na Vercel (`process.env.VERCEL` definido): usa `x-vercel-forwarded-for` → `x-forwarded-for` (primeiro valor) → `remoteAddress`
   - Fora da Vercel: **ignora** `x-forwarded-for`, `x-real-ip`, `x-vercel-forwarded-for`; usa `remoteAddress` (IP da conexão), a menos que `TRUSTED_PROXY_HOPS > 0` (nova variável de ambiente); nesse caso usa `req.ip` (Express trust proxy)
   - Valida IPs com `net.isIP`; normaliza `::ffff:1.2.3.4` → `1.2.3.4`; devolve `'unknown'` se nada válido
2. `server.ts`: `createRateLimiter` agora chama `getClientIp` em vez de ler header diretamente
3. `.env.example`: documentada variável `TRUSTED_PROXY_HOPS`
4. Testes: `tests/clientIp.test.ts` (19 testes) + script `npm run test:client-ip`
5. Todos os testes existentes continuam passando

**Arquivos alterados:** `server/clientIp.ts` (novo), `server.ts`, `.env.example`, `tests/clientIp.test.ts` (novo), `package.json`

---

## Regras do projeto (fixas, não mudar)

- **Sem .zip**: Edite direto no repositório
- **Relatório + Prompt de continuação** ao final de cada etapa
- **Sem git add/commit/push** pelo Qwen (a Emylle faz no VS Code)
- **Uma etapa por vez**
- **Conferir caminhos reais** antes de citá-los nos relatórios
- **Não instalar pacotes** sem perguntar
- **Não mexer em**: migrations, Supabase, moduleGuard, demo, front-end
- **Não refatorar/formatar** código que não foi pedido
- **Não mover** `createRateLimiter` de arquivo
- **Não criar limite compartilhado** (é a Etapa V2)

---

## Próxima etapa: V2 — Limite compartilhado fora da memória

**Objetivo:** Substituir o rate limiter em memória (`Map` no `createRateLimiter`) por uma tabela no Supabase com função atômica no banco.

**Detalhes:**
- Nova migration SQL (a Emylle roda no SQL Editor do Supabase)
- Tabela com: `key` (name:ip), `count`, `window_start`, `window_ms`, `max_requests`
- Função atômica (`ON CONFLICT ... DO UPDATE`) para incrementar e verificar limite
- RLS habilitada; políticas para leitura/escrita apenas via service role (server-side)
- **Não expor ao cliente** — só o servidor chama
- Remover o `Map` em memória e o cleanup periódico dos limitadores
- Manter mesmos nomes, janelas, limites, mensagens, status 429, header `Retry-After`

---

## Etapas seguintes (planejamento)

### V3 — Adaptar servidor para a Vercel
- Exportar o `app` Express para que a Vercel sirva
- `vite build` gera `dist/` (frontend); Vercel serve o `dist/`
- `vercel.json` mínimo com:
  - `builds`: `@vercel/node` para `server.ts` (ou `dist/server.cjs`)
  - `routes`: tudo para o server, exceto assets estáticos
- Verificar `telemetryStore.ts` e `sandboxWidgetStore.ts` — guardam estado em memória; na Vercel (serverless) precisam de armazenamento externo (Supabase/Redis) ou serem desativados

**Nota importante:** O plano **Hobby da Vercel é só uso pessoal**; para uso comercial (produção) é necessário o plano **Pro**.

### Fase 4 — Robô de demonstração
- Continuação do trabalho do robô de demonstração (detalhes no `PROMPT_CONTINUACAO_v8.md`)

---

## Comandos para a Emylle no VS Code (PowerShell)

```powershell
# 1. Verificar status
git status

# 2. Rodar testes (todos devem passar, exceto test:verticals teste 9 que é conhecido)
npm run lint
npm run build
npm run test:client-ip
npm run test:modules-guard
npm run test:modules
npm run test:f3
npm run test:demo
npm run test:demo-data
npm run test:demo-previews
npm run test:demo-clientes
npm run test:verticals

# 3. Commit e push
git add -A
git commit -m "V1 ip do rate limiter"
git push
```
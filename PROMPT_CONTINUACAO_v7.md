# PROMPT_CONTINUACAO_v7.md — Estado do Projeto após Fase 3

> Cole este prompt em outra IA para continuar o trabalho a partir daqui.

---

## Contexto Atual

**Projeto**: Nech Flow — Plataforma SaaS multi-empresa (vertical SaaS) com atendimento IA, CRM, agenda, financeiro, estoque.

**Branch**: `main` (último commit: `dd6a77c Remove zip da fase 2`)

**Diretório**: `C:\Users\Nédia\smart-business`

**Última entrega**: Fase 3 da página pública `/demonstracao` concluída.

---

## O que foi feito na Fase 3

### Parte A — Correção C (itens de Clientes derivados de `abasFicha`)
- `src/demo/demoSectors.ts`: Novo mapa `ITENS_CLIENTES_POR_ABA` liga cada item do módulo Clientes à aba que o sustenta (`orcamentos`, `documentos`, `imagens`, `questionario`).
- Função `buildItensClientes(v)` deriva itens de `v.abasFicha` usando `v.nomesAbas` para nomes customizados (ex.: "Pedidos" em Restaurante/Padaria).
- "Cadastro e histórico" sempre incluído.
- Restaurante/Padaria (ABAS_PEDIDOS): só "Cadastro e histórico" + "Pedidos".
- Loja (ABAS_LOJA): "Cadastro e histórico" + "Pedidos" + "Documentos".
- Demais (ABAS_COMPLETAS): todos os 5 itens.

### Parte B — Nomes de exemplo sem números
- `src/demo/sampleData.ts`: Todos os nomes limpos ("Roberto Lima 1" → "Roberto Lima", "Tutor: Pedro / Pet: Thor 3" → "Pedro (pet: Thor)", etc.).
- Clientes, agenda e lançamentos financeiros atualizados nos 10 setores.

### Parte C — Prévias dos módulos Vendas, Mensagens, IA
**Novos arquivos:**
- `src/demo/modulePreviewData.ts` — Lógica pura, derivado de `verticals.ts`:
  - `buildModulePreviews(chave)` → `{ vendas, mensagens, ia }` (cada um `null` se `!temModulo`)
  - Vendas: Kanban com 4 etapas reais do LeadPipeline (FRIO, MORNO, QUENTE, PRONTO), 2 cards/etapa, valores em centavos
  - Mensagens: 3 conversas (cliente, última msg, horário, lida boolean) + cartão widget do site
  - IA: 1 conversa simulada + 3 itens base conhecimento + 1 quebra objeção
  - Vocabulário do setor (`v.rotulos`) em todos os textos
  - Exporta `formatarReais` (reaproveitado de `sampleData.ts`)
  - `ETAPAS_FUNIL_VENDAS` = `['FRIO','MORNO','QUENTE','PRONTO']`

- `src/demo/DemoModulePreviews.tsx` — Componente React:
  - Reaproveita `PreviewCard` e `ExemploFicticioBadge` do `DemoPreview.tsx`
  - Renderiza condicionalmente só o que existe
  - Mobile-first: Kanban com `overflow-x-auto`, listas semânticas, texto + cor (etapas, lida/não lida)
  - Selo "Exemplo fictício" em todos os cartões

- `tests/demoModulePreviews.test.ts` — 51 testes (estrutura, conteúdo, vocabulário por setor, segurança)
- `package.json` — Script `test:demo-previews`

**Alteração mínima:**
- `src/routes/demonstracao.tsx`: Apenas `<DemoModulePreviews setor={selectedSector} />` abaixo do `<DemoPreview />`

---

## Estado dos Testes (todos passando exceto 1 conhecido)

```
npm run test:demo           ✅ 34/34
npm run test:demo-data      ✅ 38/38
npm run test:demo-previews  ✅ 51/51
npm run test:modules        ✅ 16/16
npm run test:modules-guard  ✅ 20/20
npm run test:verticals      ✅ 10/11 (teste 9 falha pré-existente: "telas usam textos da vertical")
npm run test:kanban         ✅ 7/7
npm run lint                ✅ 0 erros
npm run build               ✅ OK
```

---

## Próximos Passos (ORDEN IMPORTANTE)

### 1. PRIMEIRO: Corrigir Rate Limiter burlável no `server.ts`
**Problema**: `createRateLimiter` usa `X-Forwarded-For` antes de `req.ip`, permitindo bypass.
**Arquivo**: `server.ts` (função `createRateLimiter`)
**Não mexer em**: migrations, Supabase, moduleGuard, server.ts (exceto o rate limiter)

### 2. DEPOIS: Fase 4 — Robô de Demonstração com limites no servidor
- Teto global diário
- Sem gravar no banco
- Limites por IP/sessão no servidor (não no cliente)

---

## Pendências Menores Conhecidas (não bloqueiam)

| Item | Local | Descrição |
|------|-------|-----------|
| `aria-labelledby` id inexistente | `src/routes/demonstracao.tsx` | `aria-labelledby={overview.nome}` aponta para id que não existe |
| Mapa de ícones duplicado | `src/routes/demonstracao.tsx` + `src/demo/demoSectors.ts` | `ICONES_SETOR` definido em dois lugares |
| `validateSearch` não valida setor | `src/routes/demonstracao.tsx` | Aceita qualquer string, fallback silencioso |
| Módulo IA sem regra no moduleGuard | `src/lib/moduleGuard.ts` | Rota `/ia/*` não tem módulo associado |
| `noindex` em `/demonstracao` | `__root.tsx` ou meta tags | Página pública deveria ter `noindex` |

---

## Regras do Projeto (resumo)

1. **Demo é pura**: `src/demo/*.ts` sem React, sem I/O, sem rede. Dados derivados de `verticals.ts`.
2. **Sem "R$" no código-fonte**: Use `formatarReais(centavos)` (Intl.NumberFormat). Valores em centavos (inteiros).
3. **Mobile-first**: Tailwind 4, colunas empilham, scroll horizontal onde necessário.
4. **Acessível**: Listas semânticas (`ul`/`li` + `role="list"`), texto + cor (nada só por cor), hierarquia de títulos.
5. **Selo "Exemplo fictício"**: Em todos os cartões da demo (componente `ExemploFicticioBadge`).
6. **Segurança**: Varredura automática nos testes — proibido `fetch`, `localStorage`, `sessionStorage`, `useSession`, `/api/`, `document.cookie`, `setInterval`, `R$` literal.
7. **Vertical-driven**: Tudo deriva de `src/config/verticals.ts` (`temModulo`, `rotulos`, `nomesAbas`, `abasFicha`, `modulos`). Não duplique listas por setor.
8. **Testes**: Vitest para arquivos `.test.ts`/`test.tsx`. Scripts no `package.json`.
9. **Não commitar**: O usuário fará `git add/commit/push` depois de revisar.

---

## Comandos para a Emylle rodar no VS Code (PowerShell)

### Janela 1 — Terminal principal (projeto)
```powershell
cd C:\Users\Nédia\smart-business
git status
npm run lint
npm run test:demo
npm run test:demo-data
npm run test:demo-previews
npm run test:modules
npm run test:modules-guard
npm run test:verticals
npm run build
```

### Janela 2 — Servidor de desenvolvimento (para testar visualmente)
```powershell
cd C:\Users\Nédia\smart-business
npm run dev
```
> Acesse `http://localhost:3000/demonstracao` no navegador.

### Janela 3 — Após confirmar tudo OK
```powershell
cd C:\Users\Nédia\smart-business
git add -A
git commit -m "F3 demonstracao"
git push
```

---

## Roteiro Manual Curto para a Emylle

1. Abra janela anônima/incógnito em `http://localhost:3000/demonstracao`
2. Percorra os 10 setores clicando nos cards:
   - **Loja**: confirme que NÃO tem Agenda (módulo oculto)
   - **Psicologia**: confirme que NÃO tem Vendas (módulo oculto)
   - Demais: têm os 6 módulos
3. Em cada setor, role até "Prévias dos módulos":
   - Confirme selo "Exemplo fictício" em TODOS os cartões (Vendas, Mensagens, IA, Financeiro, Clientes)
   - **Vendas (Kanban)**: 4 colunas, 2 cards cada, valores em moeda, vocabulário do setor (ex.: Restaurante = "Pedido"/"Cliente")
   - **Mensagens**: 3 conversas, "Lida"/"Não lida" em texto, cartão widget do site
   - **IA**: conversa simulada, 3 itens base conhecimento, 1 quebra objeção, sem markdown
4. Verifique setores específicos:
   - **Restaurante/Padaria**: Módulo Clientes NÃO mostra "Documentos", "Fotos de antes e depois", "Questionários" (só "Cadastro e histórico" + "Pedidos")
   - **Loja**: Módulo Clientes mostra "Documentos" mas NÃO "Fotos"/"Questionários"
   - Demais: mostram todos os 5 itens
5. Redimensione para mobile (DevTools → Toggle device toolbar): sem rolagem lateral, colunas empilham, Kanban scrolla horizontal
6. Aba Rede (F12): zero chamadas à API (`/api/`, `/graphql`, etc.) — tudo estático

---

## Arquivos-chave para revisar

| Arquivo | Função |
|---------|--------|
| `src/config/verticals.ts` | Fonte da verdade: 10 verticais, módulos, rótulos, abas, nomes de abas |
| `src/demo/demoSectors.ts` | `buildSectorOverview`, `buildItensClientes`, `listDemoSectors` |
| `src/demo/moduleDescriptions.ts` | Descrições fixas dos 6 módulos (base para overview) |
| `src/demo/sampleData.ts` | `buildSectorSample` — dados de exemplo Fase 2 (clientes, agenda, financeiro/estoque) |
| `src/demo/modulePreviewData.ts` | `buildModulePreviews` — prévias Fase 3 (vendas, mensagens, ia) |
| `src/demo/DemoPreview.tsx` | Componente Fase 2 (clientes, agenda, financeiro/estoque) |
| `src/demo/DemoModulePreviews.tsx` | Componente Fase 3 (vendas, mensagens, ia) |
| `src/routes/demonstracao.tsx` | Página pública — monta tudo junto |
| `tests/demoModulePreviews.test.ts` | Testes Fase 3 (51 testes) |

---

## Lembretes para a Próxima IA

- **NÃO** instale pacotes
- **NÃO** faça `git add/commit/push`
- **NÃO** mexa em `server.ts` (exceto rate limiter), migrations, Supabase, moduleGuard
- **NÃO** refatore ou formate cosmeticamente
- **SIGA** o código existente — ele vale mais que este prompt
- **RODE** os testes e lint antes de dizer que terminou
- **CRIE** `RELATORIO_FASE_4.md` e `PROMPT_CONTINUACAO_v8.md` ao final
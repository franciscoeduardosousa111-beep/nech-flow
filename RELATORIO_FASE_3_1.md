# RELATORIO_FASE_3_1.md — Correções da Fase 3 (Itens de Clientes, Textos do Kanban, Testes)

## Resumo
Corrigidos dois problemas na página de demonstração (/demonstracao) e adicionados testes automatizados para proteger as correções.

---

## Arquivos Alterados

### 1. `src/demo/demoSectors.ts` — Problema 1 (Rótulos errados nos itens de Clientes)
**Função:** `buildItensClientes`

**Antes:**
```typescript
const nomeAba = v.nomesAbas[aba];
itens.push(nomeAba || itemBase);
```
Todos os itens (Fotos, Questionários, Documentos, Orçamentos) recebiam o nome customizado da aba (`v.nomesAbas[aba]`). Resultado: "Fotos de antes e depois" virava "Imagens", "Questionários" virava "Questionário", "Documentos com modelos..." virava "Documentos".

**Depois:**
```typescript
const nomeAba = chave === 'orcamentos' ? v.nomesAbas[aba] : undefined;
itens.push(nomeAba || itemBase);
```
Apenas o item de **orçamentos** usa o nome customizado da aba (ex.: "Pedidos" em Restaurante/Padaria/Loja). Os demais itens mantêm o texto base de `ITENS_CLIENTES_POR_ABA.itemBase`.

---

### 2. `src/demo/modulePreviewData.ts` — Problema 2 (Textos do Kanban com erro de gênero/vocabulário)
**Função:** `buildVendaCards`

**Antes (títulos com particípios/adjetivos flexionados):**
```typescript
FRIO:   [`Novo ${clienteLabel.toLowerCase()} interessado`, `Contato inicial — ${vendaLabel}`]
MORNO:  [`${clienteLabel} pediu orçamento`, `Aguardando resposta — ${vendaLabel}`]
QUENTE: [`Orçamento aprovado — ${vendaLabel}`, `Negociação final — ${vendaLabel}`]
PRONTO: [`${vendaLabel} fechada`, `Pagamento confirmado — ${vendaLabel}`]
```
Problemas: "Pedido fechada" (feminino em "Pedido" masculino), "Novo paciente interessado" em funil de vendas.

**Depois (construções neutras, sem flexão de gênero):**
```typescript
FRIO:   [`Novo interesse — ${clienteLabel}`, `Contato inicial — ${vendaLabel}`]
MORNO:  [`Solicitação de orçamento — ${vendaLabel}`, `Aguardando resposta — ${vendaLabel}`]
QUENTE: [`Orçamento aprovado — ${vendaLabel}`, `Negociação final — ${vendaLabel}`]
PRONTO: [`Fechamento — ${vendaLabel}`, `Pagamento confirmado — ${vendaLabel}`]
```
Todos os títulos usam substantivos neutros ("Fechamento", "Pagamento confirmado", "Novo interesse", "Solicitação de orçamento") seguidos do rótulo do setor via `v.rotulos.venda` ou `v.rotulos.cliente`.

---

### 3. `tests/demoClientesItens.test.ts` — Problema 3 (Testes de proteção)
Novo arquivo de testes derivado 100% de `verticals.ts` (sem listas copiadas por setor), cobrindo:

**Problema 1 — Itens de Clientes:**
- Para cada setor: Fotos existe ⇔ `imagens` em `abasFicha`
- Para cada setor: Questionários existe ⇔ `questionario` em `abasFicha`
- Para cada setor: Documentos existe ⇔ `documentos` em `abasFicha`
- Item de orçamentos usa `v.nomesAbas.orcamentos`
- "Cadastro e histórico" sempre existe
- Textos de Fotos/Questionários/Documentos são exatamente os de `ITENS_CLIENTES_POR_ABA.itemBase`
- Restaurante/Padaria: sem Fotos/Questionários/Documentos; têm "Pedidos"
- Loja: tem Documentos; sem Fotos/Questionários; tem "Pedidos"

**Problema 2 — Textos do Kanban:**
- Nenhum título termina com "fechada"
- Nenhum título contém "interessado"/"interessada" como palavra flexionada
- Restaurante: sem "Pedido fechada" nem "Pedido interessado(a)"
- Títulos usam padrões neutros: "Fechamento —", "Pagamento confirmado —", "Novo interesse —", "Solicitação de orçamento —"
- Vocabulário do setor ainda aparece ("Pedido", "Venda", "Paciente", etc.)

---

## Resultado dos Comandos

| Comando | Status | Detalhes |
|---------|--------|----------|
| `npm run lint` | ✅ PASS | TypeScript sem erros |
| `npm run build` | ✅ PASS | Build de produção bem-sucedido (chunk warning esperado) |
| `npm run test:demo` | ✅ PASS | 34 testes (demoSectors) |
| `npm run test:demo-previews` | ✅ PASS | 51 testes (modulePreviewData) |
| `npm run test:demo-clientes` | ✅ PASS | **13 testes novos** (Fase 3.1) |
| `npm run test:demo-data` | ✅ PASS | 38 testes (sampleData) |
| `npm run test:modules` | ✅ PASS | 16 testes |
| `npm run test:modules-guard` | ✅ PASS | 20 testes |
| `npm run test:verticals` | ⚠️ 1 falha conhecida | Teste 9 falha (conhecido, não relacionado a esta fase) |

---

## Verificado

✅ **Problema 1 corrigido:** Itens de Clientes agora mostram textos corretos por setor:
- Odontologia/Medicina/Veterinária/Fisioterapia/Psicologia/Estética/Serviços: "Fotos de antes e depois", "Questionários", "Documentos com modelos...", "Orçamentos"
- Restaurante/Padaria/Loja: "Pedidos" (nome customizado), sem Fotos/Questionários (Restaurante/Padaria), Loja tem "Documentos com modelos..."

✅ **Problema 2 corrigido:** Títulos do Kanban neutros em todos os setores com Vendas:
- "Fechamento — Pedido" (Restaurante), "Fechamento — Venda" (Loja/Odonto/etc.)
- "Novo interesse — Cliente/Paciente/Tutor"
- "Solicitação de orçamento — Pedido/Venda"
- Sem "fechada", "interessado", "aprovada" flexionados

✅ **Testes protegem as correções:** 13 testes novos falhariam no código antigo e passam no código corrigido.

✅ **Regras respeitadas:**
- Kanban com scroll horizontal no mobile intacto (`overflow-x-auto`)
- Regra "sem R$ no código-fonte" mantida (testes de varredura passam)
- Não instalou pacotes, não mexeu em server.ts/moduleGuard/migrations/Supabase
- Não fez refatoração cosmética

---

## NÃO Verificado

❌ Não testei visualmente no navegador (a Emylle testou e aprovou o Kanban mobile anteriormente)
❌ Não verifiquei se há outros textos com flexão de gênero em Mensagens/IA além do Kanban (a correção focou no Kanban conforme solicitado; textos de Mensagens e IA usam `v.rotulos` e não apresentaram o mesmo padrão problemático nos testes existentes)
❌ Não rodei testes de integração/E2E (não existem no projeto)

---

## Próximos Passos (conforme PROMPT_CONTINUACAO_v8.md)

1. **Corrigir rate limiter do `server.ts`**: `createRateLimiter` usa `X-Forwarded-For` antes de `req.ip`
2. **Fase 4**: Robô de demonstração com limites no servidor, teto global diário, sem gravar no banco
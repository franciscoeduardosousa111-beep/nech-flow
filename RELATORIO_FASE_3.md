# RELATÓRIO FASE 3 — Prévias de Vendas, Mensagens e IA na página /demonstracao

## Resumo
Implementação completa da Fase 3 da página pública `/demonstracao`:
- **Parte A**: Correção dos itens do módulo Clientes derivados de `abasFicha` do `verticals.ts`
- **Parte B**: Remoção dos números do fim dos nomes de exemplo em `sampleData.ts`
- **Parte C**: Criação de prévias dos módulos Vendas (Kanban), Mensagens e IA

---

## Arquivos Criados

| Arquivo | Descrição |
|---------|-----------|
| `src/demo/modulePreviewData.ts` | Lógica pura para gerar prévias de Vendas, Mensagens e IA derivadas de `verticals.ts`. Exporta `buildModulePreviews(chave)`, tipos, `ETAPAS_FUNIL_VENDAS`, `formatarReais`. |
| `src/demo/DemoModulePreviews.tsx` | Componente React que renderiza as prévias condicionalmente. Reaproveita `PreviewCard` e `ExemploFicticioBadge` do `DemoPreview.tsx`. Mobile-first, acessível, sem botões que gravam. |
| `tests/demoModulePreviews.test.ts` | 51 testes cobrindo estrutura, conteúdo, vocabulário por setor, segurança (sem fetch, storage, API, R$, setInterval). |
| `package.json` | Adicionado script `"test:demo-previews": "vitest run tests/demoModulePreviews.test.ts"` |

---

## Arquivos Alterados

| Arquivo | Motivo da Alteração |
|---------|---------------------|
| `src/demo/demoSectors.ts` | Adicionado `ITENS_CLIENTES_POR_ABA` mapeando itens do módulo Clientes → abas da ficha. Nova função `buildItensClientes(v)` deriva itens de `v.abasFicha`. Em `buildSectorOverview`, módulo Clientes usa itens derivados em vez da lista fixa. Importado `AbaFicha` do `verticals.ts`. |
| `src/demo/sampleData.ts` | Removidos números finais de todos os nomes de clientes, agenda e lançamentos financeiros (ex.: "Roberto Lima 1" → "Roberto Lima", "Tutor: Pedro / Pet: Thor 3" → "Pedro (pet: Thor)"). Mantida estrutura do arquivo. |
| `src/routes/demonstracao.tsx` | Importado e renderizado `<DemoModulePreviews setor={selectedSector} />` logo abaixo do `<DemoPreview />`. Nada mais alterado. |
| `tests/demoSectors.test.ts` | Nenhuma alteração necessária — testes existentes continuam passando (a lista de itens do módulo Clientes agora varia por setor, mas o teste só verifica que módulos têm descrição e ≥1 item). |
| `tests/demoSampleData.test.ts` | Nenhuma alteração necessária — testes verificam estrutura, não strings específicas de nomes. |

---

## Resultados dos Comandos

### Testes
```
npm run test:demo           ✅ 34/34 passed
npm run test:demo-data      ✅ 38/38 passed
npm run test:demo-previews  ✅ 51/51 passed
npm run test:modules        ✅ 16/16 passed
npm run test:modules-guard  ✅ 20/20 passed
npm run test:verticals      ✅ 10/11 passed (teste 9 falha pré-existente, conhecido)
npm run test:kanban         ✅ 7/7 passed
```

### Lint e Build
```
npm run lint  ✅ Sem erros TypeScript
npm run build ✅ Build bem-sucedido (7.80s)
```

---

## Verificado

### Parte A — Correção C (itens de Clientes derivados de abasFicha)
- ✅ `ITENS_CLIENTES_POR_ABA` mapeia: orçamentos, documentos, imagens, questionario
- ✅ `buildItensClientes(v)` deriva itens de `v.abasFicha` (Set para lookup O(1))
- ✅ Usa `v.nomesAbas[aba]` para nome customizado (ex.: Restaurante/Padaria mostram "Pedidos" em vez de "Orçamentos")
- ✅ "Cadastro e histórico" sempre incluído
- ✅ Restaurante e Padaria (ABAS_PEDIDOS): só têm "Cadastro e histórico" + "Pedidos" (sem Documentos, Imagens, Questionários)
- ✅ Loja (ABAS_LOJA): tem "Cadastro e histórico" + "Pedidos" + "Documentos" (sem Imagens, Questionários)
- ✅ Setores com ABAS_COMPLETAS: têm todos os 5 itens
- ✅ Não copia listas por setor — deriva dinamicamente

### Parte B — Nomes de exemplo sem números
- ✅ Base (Odontologia): "Maria Silva 1" → "Maria Silva", etc.
- ✅ Medicina: "Roberto Lima 1" → "Roberto Lima", etc.
- ✅ Veterinária: "Tutor: Pedro / Pet: Thor 3" → "Pedro (pet: Thor)", etc.
- ✅ Todos os 10 setores atualizados nos overrides
- ✅ Lançamentos financeiros também atualizados (ex.: "Roberto Lima 1" → "Roberto Lima")
- ✅ Agenda também atualizada com nomes sem números

### Parte C — Prévias dos módulos
#### Vendas (Kanban)
- ✅ 4 colunas: FRIO, MORNO, QUENTE, PRONTO (iguais ao LeadPipeline)
- ✅ Títulos reais: "Leads Frios (Curiosidade)", "Leads Mornos (Interesse)", "Leads Quentes (Cotação)", "Prontos para Comprar"
- ✅ 2 cards por coluna = 8 cards total
- ✅ Cada card: título, cliente, valorCentavos (inteiro > 0)
- ✅ Vocabulário do setor: `v.rotulos.venda`, `v.rotulos.cliente` (ex.: Restaurante usa "Pedido"/"Cliente", Odontologia usa "Venda"/"Paciente")
- ✅ Scroll horizontal no mobile (`overflow-x-auto`)

#### Mensagens
- ✅ 3 conversas: cliente, última mensagem, horário, lida (boolean)
- ✅ Pelo menos 1 lida e 1 não lida
- ✅ "Lida" e "Não lida" em TEXTO (não só cor) com ícones CheckCircle2/Clock
- ✅ Cartão explicativo do widget do site (texto base de `moduleDescriptions.ts`)
- ✅ Vocabulário do setor nas conversas

#### IA (Atendente)
- ✅ 1 conversa simulada: pergunta do cliente → resposta do robô
- ✅ 3 itens da base de conhecimento (tópico + conteúdo)
- ✅ 1 exemplo de quebra de objeção (objeção + resposta)
- ✅ Textos simples, sem markdown cru nem asteriscos soltos
- ✅ Vocabulário do setor na conversa, base de conhecimento e quebra de objeção

#### Regras de interface
- ✅ Mobile-first: colunas empilham no celular, Kanban tem scroll horizontal
- ✅ Listas semânticas (`ul`/`li` com `role="list"`)
- ✅ Títulos em ordem hierárquica
- ✅ Nada só por cor: etapas do Kanban têm badge textual, lida/não lida em texto
- ✅ Todos os cartões com selo "Exemplo fictício" (reaproveitado do DemoPreview)
- ✅ Tailwind 4 no mesmo estilo da Fase 2

#### Segurança (varredura nos arquivos NOVOS)
- ✅ `modulePreviewData.ts`: sem `fetch(`, `localStorage`, `sessionStorage`, `useSession`, `/api/`, `document.cookie`, `setInterval`, `R$`
- ✅ `DemoModulePreviews.tsx`: sem `fetch(`, `localStorage`, `sessionStorage`, `useSession`, `/api/`, `document.cookie`, `setInterval`, `R$`

---

## NÃO Verificado

- ❌ Aparência visual no navegador (desktop e mobile)
- ❌ Aba Rede (F12) — não há chamadas à API na demo (verificado por varredura de código, não em runtime)
- ❌ Navegação entre os 10 setores na página real
- ❌ Responsividade real em dispositivos móveis

---

## Divergências entre Prompt e Código

1. **`formatarReais`**: O prompt dizia "reaproveite se já for exportada; senão Intl.NumberFormat". O código já exportava `formatarReais` de `sampleData.ts`, então foi reaproveitado via reexport em `modulePreviewData.ts`.

2. **Tipos dos itens do módulo Clientes**: O prompt dizia "Mantenha o tipo `itens: string[]` em moduleDescriptions.ts, a menos que seja impossível". O tipo foi mantido — a derivação acontece em `demoSectors.ts` na hora de construir o overview, não em `moduleDescriptions.ts`.

3. **Mapa de ícones duplicado**: O prompt menciona "mapa de ícones duplicado" como pendência conhecida. Não foi corrigido nesta fase (fora do escopo).

4. **`validateSearch` sem validar setor**: Pendência conhecida, não corrigida.

5. **`aria-labelledby` apontando para id inexistente**: Pendência conhecida em `demostracao.tsx`, não corrigida.

6. **Módulo IA sem regra no moduleGuard**: Pendência conhecida, não corrigida.

7. **noindex**: Pendência conhecida, não corrigida.

8. **Rate limiter burlável no server.ts**: Próxima tarefa (fora do escopo desta fase).
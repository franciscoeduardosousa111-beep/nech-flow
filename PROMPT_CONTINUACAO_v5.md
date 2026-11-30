# Prompt de Continuação — Fase 2 da Página Pública de Demonstração (Nech Flow)

---

## O que foi feito na Fase 1 ✅

### Arquivos criados
- `src/demo/moduleDescriptions.ts` — Descrições puras dos 6 módulos (título, frase, itens)
- `src/demo/demoSectors.ts` — Lógica pura derivando de `verticals.ts` (listDemoSectors, buildSectorOverview, parseDemoSector, MODULOS_EXTRA_NA_VENDA)
- `src/routes/demonstracao.tsx` — Rota pública `/demonstracao` (landing page completa, mobile-first)
- `tests/demoSectors.test.ts` — 34 testes cobrindo todos os requisitos
- `package.json` — Script `test:demo` adicionado

### Arquivos alterados
- `src/routes/__root.tsx` — Agora renderiza `/demonstracao` fora do `AppLayout` (só `<Outlet />`)
- `src/routeTree.gen.ts` — Regenerado pelo build (inclui a nova rota)

### Funcionalidades implementadas
1. **Rota pública `/demonstracao`** — Sem login, sem menu lateral, sem avisos vermelhos
2. **Topo** — Logo "Nech Flow", título, subtítulo, faixa fixa "Demonstração: somente visualização. Nada é gravado."
3. **Seleção de setor** — 10 cartões (2 colunas mobile, 5 desktop), ícones Lucide, estado selecionado destacado, acessível (aria-pressed, foco visível)
4. **Painel do setor** — Vocabulário (cliente/agenda/profissional/agendamento), mapa de regiões em texto, abas da ficha
5. **Módulos incluídos** — Cartões com ícone, título, frase, itens, badge "Módulo extra" no Financeiro
6. **Módulos não incluídos** — Cartões cinza "Não vem incluído neste setor. Pode ser contratado à parte." (só Psicologia sem Vendas, Loja sem Agenda)
6. **URL `?setor=`** — Abre no setor direto, atualiza ao trocar sem recarregar
7. **Botão de contato** — Só aparece se `DEMO_CONTACT_URL` não estiver vazia (string vazia por enquanto)
8. **Zero chamadas de rede/storage** — Confirmado por testes (sem fetch, localStorage, sessionStorage, useSession, /api/, document.cookie)

### Verificações passadas
- `npm run lint` — 0 erros TypeScript
- `npm run build` — Build limpo, routeTree.gen.ts atualizado
- `npm run test:demo` — 34 testes passando
- `npm run test:verticals` — 10/11 passando (teste 9 falha desde antes, não é da Fase 1)
- `npm run test:modules` — 16 testes passando
- `npm run test:modules-guard` — 20 testes passando

### O que NÃO foi verificado (não consigo abrir navegador)
- Render visual real da página em `localhost:3000/demonstracao`
- Responsividade em celular vs desktop
- Navegação por teclado e leitores de tela
- Comportamento do botão "Falar com a Nech Flow" (não aparece pois URL vazia)

---

## O que falta (Fases 2, 3, 4) 📋

### Fase 2 — Dados de exemplo fixos por setor
- Criar `src/demo/sampleData.ts` com dados mockados por setor:
  - Clientes (3–5 por setor, com vocabulário correto)
  - Agenda (atendimentos de hoje/amanhã)
  - Financeiro (receitas, despesas, estoque)
- Testes em `tests/demoSampleData.test.ts` + script `test:demo-data`
- Exibir na página: prévia de lista de clientes, agenda do dia, resumo financeiro

### Fase 3 — Prévias dos demais módulos
- Vendas/Kanban: quadro com colunas e cards de exemplo
- Mensagens: conversa mockada + explicação do widget do site
- Estoque: itens de exemplo
- IA: explicação do simulador, base de conhecimento, quebra de objeções
- Atualizar página para mostrar abas/expanders para cada módulo

### Fase 4 — Limpar app real + limite robô de teste
- Trocar erros vermelhos por "Entre com uma empresa" nas telas que precisam de workspace
- Limite do robô: 10 msgs/visita, 300 chars/msg, 30 msgs/hora/IP no servidor
- Chave da IA só no servidor, nada gravado no banco
- SuperAdmin sem limites

---

## Decisões e pendências 📝

| Item | Decisão | Status |
|------|---------|--------|
| Módulo extra na venda | `MODULOS_EXTRA_NA_VENDA = ['financeiro']` em `demoSectors.ts` com comentário "decisão comercial; revisar com a Emylle" | ✅ Implementado |
| URL de contato | `DEMO_CONTACT_URL = ''` (vazia) — botão não aparece | ✅ Implementado |
| Ícone Odontologia | Usado `Smile` (não existe `Tooth` no lucide-react 0.546) | ✅ Implementado |
| Teste 9 verticals | Falha conhecida pré-existente, não corrigir nesta fase | ⏸️ Pendente |

---

## Como rodar os testes da Fase 1

```bash
# No terminal do VS Code
npm run lint
npm run build
npm run test:demo
npm run test:verticals
npm run test:modules
npm run test:modules-guard
```

---

## Roteiro de teste manual para a Emylle

1. **Janela anônima** → `localhost:3000/demonstracao` → Abre sem login, sem menu lateral, sem avisos vermelhos?
2. Clica nos 10 setores → Vocabulário, mapa e abas mudam?
3. **Psicologia** → Vendas em "Não vêm neste setor"? **Loja** → Agenda em "Não vêm"?
4. Financeiro tem badge "Módulo extra" e **nenhum preço (R$)** aparece?
5. `localhost:3000/demonstracao?setor=padaria` → Abre na Padaria? Troca setor → URL muda sozinha?
6. Reduz janela ao tamanho de celular → Nada cortado, layout responsivo?
7. Volta para `localhost:3000/` (logada) → App normal com menu e seletor de empresa?

---

## Próximos passos para o agente

1. Ler este arquivo e `src/demo/*.ts`, `src/routes/demonstracao.tsx` para entender o estado atual
2. Implementar **Fase 2** (`src/demo/sampleData.ts` + testes + integração na página)
3. Atualizar este arquivo para `PROMPT_CONTINUACAO_v6.md` com o que foi feito na Fase 2
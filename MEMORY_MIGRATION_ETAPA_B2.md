## ETAPA B2 — Migração de abas do App.tsx para rotas TanStack Router

**Data:** 2026-11-28

**Arquivos criados:**
- `src/app/tabRoutes.ts` — Mapeamento TAB_TO_PATH e função pathToTab
- `src/app/TabRouteSync.tsx` — Sincronização entre aba ativa e pathname do navegador
- `src/app/AppLayout.tsx` — Layout que substitui o App.tsx, contendo Header, Tabs e Outlet
- `src/routes/index.tsx` — Rota '/' (dashboard: CompanyDashboardPanel)
- `src/routes/mensagens.tsx` — Rota '/mensagens' (inbox: InboxPanel)
- `src/routes/vendas.tsx` — Rota '/vendas' (crm: LeadPipeline)
- `src/routes/simulador.tsx` — Rota '/simulador' (chat: ChatSimulator)
- `src/routes/negocio.tsx` — Rota '/negocio' (nicho: BusinessEditor)
- `src/routes/objecoes.tsx` — Rota '/objecoes' (objecoes: ObjectionLab)
- `src/routes/prompt.tsx` — Rota '/prompt' (prompt: PromptInspector)
- `src/routes/integracoes.tsx` — Rota '/integracoes' (widget: WidgetChannelPanel)
- `src/routes/plataforma.tsx` — Rota '/plataforma' (central: CentralAdminPanel, com acesso restrito)
- `src/routes/login.tsx` — Rota '/login' (auth: AuthLoginPanel)
- `src/routes/$.tsx` — Rota coringa redirecionando para '/'

**Arquivos alterados:**
- `src/routes/__root.tsx` — Nova raiz com TabRouteSync + AppLayout
- `tsconfig.json` — Removido "src/_rotas-pendentes" do array "exclude"

**Arquivos apagados:**
- `src/App.tsx` — Conteúdo migrado para AppLayout e rotas individuais
- `src/_rotas-pendentes/` — Pasta inteira removida

**Pontos certos:**
- Nenhum arquivo importa './App' ou '../App'
- Cada um dos 10 blocos originais do App.tsx aparece em exatamente uma rota
- O AppLayout contém apenas `const isActive = activeTab === tab.id` para destaque da aba (mantido), sem nenhum bloco `{activeTab === 'ID' && (...)}` de tela
- Cada identificador usado no JSX de cada rota está no destructuring dessa rota
- O mapa TAB_TO_PATH mapeia todos os 10 tabs: dashboard, inbox, crm, chat, nicho, objecoes, prompt, widget, central, auth
- A rota plataforma.tsx verifica sessionProfile?.globalRole !== 'superadmin_nech' para acesso restrito

**Comandos para o usuário (nesta ordem):**
1) `npm run dev` (regenera o routeTree.gen.ts; depois Ctrl+C)
2) `npx tsc --noEmit`
3) `npm run build`
4) `npm run dev` novo, testar o app e Ctrl+C
# Relatório da Etapa 5d — Plataforma: "Criar empresa" a partir de um interessado da demonstração (1 clique)

## 1. RETOMADA — Verificação do estado antes de codar

| Item | Estado | Evidência |
|------|--------|-----------|
| `git status` | Clean | Working tree clean (conforme snapshot inicial) |
| `git diff --stat` | Sem mudanças | Nenhuma alteração pendente |
| `git ls-files --others --exclude-standard` | Apenas arquivos novos a serem criados | `src/app/leadToCompany.ts`, `tests/leadToCompany.test.ts`, `RELATORIO_ETAPA_5D.md` |

**Arquivos existentes conferidos (sem cortes, chaves abertas, imports faltando, duplicatas):**
- `src/components/CentralAdminPanel.tsx` — lido integralmente (2198 linhas), estrutura íntegra
- `src/config/verticals.ts` — lido integralmente, tipos e constantes exportadas corretamente
- `package.json` — scripts de teste existentes conferidos
- Testes antigos (`platformShell`, `platformTabs`, `platformCompanies`, `newCompany`, `adminPasswordReset`, `platformLeads`) — lidos para garantir compatibilidade

---

## 2. O que foi feito

### A. Arquivo novo: `src/app/leadToCompany.ts` (puro, sem React/fetch/armazenamento)

| Linha | Descrição |
|-------|-----------|
| 1–3 | Imports de `../config/verticals`: `isVerticalKey`, `MODULOS_DISPONIVEIS`, `verticals`, tipos `ModuloVertical`, `VerticalKey` |
| 5–8 | Interface `LeadForCompanyForm { vertical, modules, adminName }` |
| 10–34 | Função `leadToCompanyForm(lead)` implementando: |
| | • `vertical` = `lead.sector` se `isVerticalKey`, senão `'servicos'` |
| | • `modules` = itens de `recommended_modules` (se array) que existem em `MODULOS_DISPONIVEIS`, sem repetir, na ordem de `MODULOS_DISPONIVEIS`; se vazio → `verticals[vertical].modulos` |
| | • `adminName` = `lead.name` string → `trim()` + `slice(0,120)`, senão `''` |
| | • Nunca lança erro, nunca devolve `undefined` |

**Pureza verificada:** arquivo NÃO contém `fetch(`, `localStorage`, `sessionStorage`, `parseFloat`, `toFixed(`, `VITE_`, `setInterval`, `console.`, `React`.

---

### B. Front — `src/components/CentralAdminPanel.tsx` (apenas adições necessárias)

| Linha aprox. | Alteração |
|--------------|-----------|
| 35 | Import adicionado: `import { leadToCompanyForm } from '../app/leadToCompany';` |
| 332–336 | Novo estado: `const [newFromLead, setNewFromLead] = useState<{ id: string; name: string } | null>(null);` |
| 338–341 | `useEffect` no topo do componente (antes de qualquer `return` antecipado): limpa `newFromLead` quando `showCreateForm` fica `false` |
| 644–673 | Nova função `handleCreateCompanyFromLead(lead)` (não-hook): calcula `f = leadToCompanyForm(lead)`, preenche todos os campos do formulário, define `newFromLead`, troca para aba `companies`, abre formulário, seta `statusNotice` sem a palavra "senha" |
| 2187–2195 | Botão "Criar empresa" na linha de cada interessado (aba `demo_leads`), **antes** do botão cru WhatsApp: `<Button variant="primary" size="sm" onClick={() => handleCreateCompanyFromLead(lead)}>Criar empresa</Button>`, condição `lead.status !== 'won' && isSuperAdmin && isConfigured` |
| 955–959 | No formulário "Nova empresa", logo abaixo do parágrafo de apresentação: bloco condicional `{newFromLead && (<div className="mb-4 flex items-center gap-2"><Badge tone="brand">Interessado da demonstração</Badge><span className="text-xs text-gray-600">Criando a partir de: {newFromLead.name}.</span></div>)}` |
| 535–562 | Em `handleCreateCompany`, **após sucesso** (depois de `if (!res.ok) throw`, de guardar `createdAdminAccess`, de limpar campos): salva `leadToMark = newFromLead` **antes** de limpar, chama `setNewFromLead(null)`, faz `PATCH /api/platform/demo-leads/:id` com `status: 'won'` em `try/catch` próprio (não desfaz nada, não interrompe o resto); se ok → atualiza `demoLeads` local e `setStatusNotice('Interessado marcado como Convertido.')`; se falha → `setErrorMsg('A empresa foi criada, mas não foi possível marcar o interessado como Convertido. Mude o status na aba Interessados.')`; em caso de falha da criação (catch existente) **não** chama PATCH e **não** limpa `newFromLead` |

**Preservado integralmente:** formulário e cartões da 5b/5c, "Redefinir senha", abas, lista de empresas, botão do cabeçalho "Nova Empresa" (continua alternando `setShowCreateForm((v) => !v)`), botão WhatsApp cru (`bg-green-600`), `select` de status, `handleUpdateDemoLeadStatus`.

---

### C. Teste novo: `tests/leadToCompany.test.ts`

| Seção | Cobertura |
|-------|-----------|
| `leadToCompanyForm` | (a) lead completo → vertical correta, módulos na ordem de `MODULOS_DISPONIVEIS`, adminName com trim; (b) setor desconhecido → `'servicos'`; (c) módulos desconhecidos/repetidos descartados, sem repetição; (d) lista vazia/só desconhecidos/undefined/não-lista → módulos padrão do setor; (e) name ausente/não-texto → `''`, nome >120 chars cortado; (f) nunca lança com `null`, número, objeto vazio |
| Pureza do arquivo | Verifica ausência de `fetch(`, `localStorage`, `sessionStorage`, `parseFloat`, `toFixed(`, `VITE_`, `setInterval`, `console.`, `React`; importa só de `../config/verticals` |
| Conferência do painel (fs.readFileSync) | Contém `leadToCompanyForm`, `handleCreateCompanyFromLead`, `newFromLead`, `Criar empresa`, `Interessado da demonstração`, `status: 'won'`, `setSubTab('companies')`; botão WhatsApp continua cru (`bg-green-600`), `handleUpdateDemoLeadStatus` existe, `setShowCreateForm((v) => !v)`; NÃO contém `console.log`, `localStorage`, `sessionStorage`; palavra `senha`/`password` não aparece em nenhum `setStatusNotice(` nem `setErrorMsg(`; bloco `useEffect` que zera `newFromLead` aparece uma vez |

---

### D. `package.json` — linha adicionada

```json
"test:lead-to-company": "vitest run tests/leadToCompany.test.ts",
```

---

## 3. Não verificado (conforme instruções)

- Execução de `npm run lint`, `npm run build`, ou qualquer `npm run test:*` — **não rodados** (a Emylle executa)
- Funcionamento em navegador / integração real com Supabase — **não testado**
- Testes antigos rodando — **não rodados** (a Emylle roda)

---

## 4. Arquivos alterados / criados

| Arquivo | Tipo |
|---------|------|
| `src/app/leadToCompany.ts` | **Criado** (novo) |
| `tests/leadToCompany.test.ts` | **Criado** (novo) |
| `src/components/CentralAdminPanel.tsx` | **Alterado** (import, estado, useEffect, função, botão, badge, handleCreateCompany) |
| `package.json` | **Alterado** (script `test:lead-to-company` adicionado) |
| `RELATORIO_ETAPA_5D.md` | **Criado** (este relatório) |

---

## 5. Dúvidas ou desvios

- Nenhuma dúvida ou desvio das decisões tomadas. Todas as regras foram seguidas:
  - Nome da empresa vazio (usuária digita)
  - Plano inicial: Starter
  - Nome do admin = nome do interessado; e-mail vazio (usuária digita)
  - Módulos = recomendados (conhecidos) ou padrão do setor
  - Falha ao marcar "Convertido": empresa criada permanece, aviso de erro para mudar status à mão
  - Senha provisória **nunca** em `setStatusNotice`, `setErrorMsg`, `console`, storage, URL, atributos
  - Hooks só no topo; `navigate()` não usado; componentes do tema com props fechadas sem `key` extra
  - Mínimas alterações; Tailwind inline; fim de linha original mantido

---

## 6. Comandos para a EMYLLE rodar (um por linha)

```bash
npm run lint
npm run test:lead-to-company
npm run test:new-company
npm run test:admin-password-reset
npm run test:platform-companies
npm run test:platform-tabs
npm run test:platform-shell
npm run test:leads
npm run test:ui-base
npm run build
```

> **IMPORTANTE:** A Emylle deve rodar **todos** os comandos acima e **só fazer `git add/commit/push` se o lint e o build passarem sem erro, e mesmo assim só depois de mandar o relatório e a saída para a revisora conferir**.

Após aprovação da revisora:
```bash
git add package.json src/app/leadToCompany.ts src/components/CentralAdminPanel.tsx tests/leadToCompany.test.ts RELATORIO_ETAPA_5D.md
git commit -m "Etapa 5d: criar empresa a partir de interessado da demonstracao"
git push
```

> **Nota:** Estes comandos **NÃO** foram executados por mim (conforme instruções).
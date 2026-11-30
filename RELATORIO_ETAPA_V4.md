# RELATORIO_ETAPA_V4 — Quiz-diagnóstico + demonstração interativa no Sandbox

## Resumo
Implementação completa do fluxo de 3 telas na página `/demonstracao`: **Boas-vindas → Quiz-diagnóstico → Resultado personalizado → Entrar na demonstração (Sandbox Local)**. Tudo 100% client-side, sem chamadas externas, sem gravação no Supabase, sem envio de WhatsApp.

---

## Arquivos criados/alterados (caminhos reais confirmados)

### Novos arquivos
| Arquivo | Descrição |
|---------|-----------|
| `src/demo/quizDiagnostico.ts` | Lógica pura do quiz (tipos, perguntas, regras fixas dor→módulo, `diagnosticar()`, `buildSandboxConfig()`) |
| `src/demo/QuizDiagnosticoUI.tsx` | Componente React do stepper com 4 perguntas (P1/P2 seleção única, P3/P4 multi-seleção) |
| `src/demo/ResultadoDiagnostico.tsx` | Tela de resultado com resumo, cards de módulos, explicação por aba com sub-abas reais, botão "Entrar na demonstração" |
| `tests/quizDiagnostico.test.ts` | 54 testes cobrindo `diagnosticar()`, `buildSandboxConfig()`, restrições por setor, segurança |

### Arquivos alterados
| Arquivo | Alteração |
|---------|-----------|
| `src/routes/demonstracao.tsx` | Refatorado para fluxo de 3 estados locais (`boasvindas` / `quiz` / `resultado`); mantém seletor de setor, vocabulário, prévias e lista de módulos incluídos/não incluídos acessíveis |
| `package.json` | Adicionado script `"test:quiz": "vitest run tests/quizDiagnostico.test.ts"` |

---

## Verificação

| Item | Status | Evidência |
|------|--------|-----------|
| Build (`npm run build`) | ✅ Verificado | Build bem-sucedido, apenas warning de chunk size |
| Lint (`npm run lint`) | ✅ Verificado | `tsc --noEmit` sem erros |
| Testes novos (`npm run test:quiz`) | ✅ Verificado | 54/54 testes passando |
| Testes demo existentes | ✅ Verificado | `test:demo` (34), `test:demo-data` (38), `test:demo-previews` (51), `test:demo-clientes` (13) — todos passando |
| Testes de regressão | ✅ Verificado | `test:client-ip` (19), `test:modules-guard` (20), `test:modules` (16), `test:f3` (21) — todos passando |

---

## Mapeamento dor → módulo usado (regras fixas, sem IA)

| Dor (chave) | Módulos recomendados |
|-------------|---------------------|
| `demora_responder`, `mesmas_duvidas`, `perde_vendas_resposta`, `horas_whatsapp` | `ia` (Atendente IA) |
| `sem_followup`, `orcamento_somem`, `clientes_somem`, `clientes_nao_voltam` | `mensagens` + `vendas` |
| `agenda_baguncada`, `faltas_remarcacoes` | `agenda` |
| `nao_sei_quem_deve`, `nao_sabe_entra_sai`, `sem_visao_vendas`, `trabalha_muito_nao_cresce` | `financeiro` + `vendas` |
| `perde_controle_estoque`, `compra_demais_falta` | `financeiro` (Estoque) |

**Clientes** sempre incluído quando o setor tem o módulo (base de tudo).

---

## Restrições por setor — CONFIRMADAS

| Setor | Restrição | Confirmado em |
|-------|-----------|---------------|
| **Psicologia** | NÃO recomenda `vendas` | `verticals.ts`: `modulos: ['clientes', 'agenda', 'mensagens', 'financeiro', 'ia']` — teste (b) passa |
| **Loja** | NÃO recomenda `agenda` | `verticals.ts`: `modulos: ['clientes', 'vendas', 'mensagens', 'financeiro', 'ia']` — teste (c) passa |

---

## Segurança — INVIOLÁVEL (confirmado por testes)

| Vetor | Status | Como verificado |
|-------|--------|-----------------|
| **Zero fetch/IA/Gemini** | ✅ | Testes de varredura em `quizDiagnostico.ts`, `QuizDiagnosticoUI.tsx`, `ResultadoDiagnostico.tsx` — nenhum contém `fetch(`, `generateContent`, `GoogleGenerativeAI` |
| **Zero gravação no Supabase** | ✅ | Nenhum arquivo contém `supabase.` (chamada de método) |
| **Zero envio de WhatsApp** | ✅ | Nenhum arquivo contém `whatsapp.` ou `WhatsApp.` (chamada de método) — `whatsappNumero` é apenas propriedade de config |
| **Selo "Dados de exemplo — nada é gravado"** | ✅ | Mantido na faixa fixa do `/demonstracao` e no modo Sandbox (AppLayout) |
| **Não mexi em server.ts, moduleGuard, migrations, widgetSecurity** | ✅ | Apenas arquivos em `src/demo/` e `src/routes/demonstracao.tsx` |

---

## Funcionamento do botão "Entrar na demonstração"

1. Chama `setSandboxBusinessConfig(buildSandboxConfig(setor, tamanho))` — cria `BusinessConfig` determinístico (`id: "demo_<setor>"`, nome amigável, nicho, tamanhoEquipe mapeado)
2. Chama `setSandboxLeads(getDefaultSandboxLeadsForBusiness(id))` — popula leads de exemplo isolados por `businessId` no localStorage (`nech_sandbox_leads_<id>`)
3. Navega para `/` (rota raiz do app) — o `AppLayout` detecta `sandboxBusinessConfig` sem sessão Supabase e renderiza o modo Sandbox com dados de exemplo

---

## Compatibilidade com SessionProvider / AppLayout

- `buildSandboxConfig()` devolve todos os campos de `BusinessConfig` (tipos/types.ts): `id`, `nomeEmpresa`, `nicho`, `tamanhoEquipe`, `telefone`, `email`, `endereco`, `cidade`, `uf`, `cnpj`, `responsavel`, `corPrimaria`, `corSecundaria`, `whatsappNumero`
- `tamanhoEquipe` mapeado: `so_eu→1`, `2_a_5→2-5`, `6_a_15→6-15`, `mais_de_15→15+`
- `id` determinístico: `demo_<setor>` (ex.: `demo_odontologia`)
- Leads isolados por `businessId` via `readCompanySandboxLeads` / `getSandboxLeadsStorageKey` — não vazam entre setores

---

## Próximos passos (para PROMPT_CONTINUACAO_v11.md)

1. Validar no deploy da Railway (`git push`)
2. Possíveis ajustes de copy/textos com a Emylle
3. Fase seguinte a definir com a Emylle
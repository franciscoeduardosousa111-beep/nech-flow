# PROMPT_CONTINUACAO_v11.md — Estado após V4 e próximos passos

## Estado atual (pós V4)

### ✅ Concluído na Etapa V4
- **Quiz-diagnóstico** implementado em `src/demo/quizDiagnostico.ts` (lógica pura, testável, sem React/efeitos colaterais)
- **4 perguntas fixas**: Setor (10 opções), Tamanho (4 opções), Dores atuais (8, multi), Dores de crescimento (8, multi)
- **Diagnóstico por regras fixas** (mapa dor→módulo), sem IA externa
- **Restrições por setor respeitadas**: Psicologia sem Vendas, Loja sem Agenda
- **Resultado personalizado**: resumo, cards de módulos recomendados, explicação por aba com sub-abas REAIS do `verticals.ts` e texto "como resolve sua dor" com vocabulário do setor
- **Fluxo de 3 telas** em `/demonstracao`: Boas-vindas → Quiz → Resultado (estados locais, sem mudar URL base)
- **Botão "Entrar na demonstração"**: configura `sandboxBusinessConfig` + leads de exemplo + navega para `/` (modo Sandbox Local)
- **Dados de exemplo isolados por setor** no localStorage (`nech_sandbox_leads_demo_<setor>`)
- **Testes**: 54 testes em `tests/quizDiagnostico.test.ts` + todos os testes existentes passando
- **Segurança**: zero fetch, zero Supabase, zero WhatsApp no fluxo (verificado por testes)
- **Build + Lint**: passando

### 📁 Arquivos novos/alterados
```
src/demo/quizDiagnostico.ts           # lógica pura (tipos, perguntas, diagnosticar, buildSandboxConfig)
src/demo/QuizDiagnosticoUI.tsx        # stepper React (4 perguntas)
src/demo/ResultadoDiagnostico.tsx     # tela resultado + botão entrar no sandbox
src/routes/demonstracao.tsx           # fluxo 3 estados (boasvindas/quiz/resultado)
tests/quizDiagnostico.test.ts         # 54 testes
package.json                          # + script "test:quiz"
```

---

## Próximos passos

### 1. Validação no deploy da Railway
```powershell
git add -A
git commit -m "V4 quiz-diagnostico + demo no sandbox"
git push
```
- A Railway fará redeploy automático (contêiner sempre ligado)
- Verificar em produção: `https://<app>.railway.app/demonstracao`
- Testar fluxo completo: escolher setor → quiz → resultado → "Entrar na demonstração" → app em modo Sandbox com dados do setor escolhido

### 2. Possíveis ajustes de copy (alinhar com a Emylle)
- Textos das perguntas/dores (P3, P4) — tom direto, vocabulário do setor
- Textos "como resolve sua dor" nas explicações por aba
- Resumo final — clareza e persuasão
- Labels dos botões e microcopy

### 3. Próxima fase (a definir com a Emylle)
Ideias pendentes (fora do escopo V4):
- **V2: Limite compartilhado** (rate-limit global por IP + por empresa) — adiado
- **Fase 4: Métricas/Indicadores no Sandbox** — mostrar KPIs simulados no dashboard do modo demonstração
- **Fase 5: Onboarding guiado no app** — tooltips/coach marks nas primeiras telas do Sandbox
- **Fase 6: Captura de lead real** — formulário "Quero isso no meu negócio" ao final da demo (webhook/email)
- **Integração WhatsApp Business API** — só quando houver empresa real configurada (fora do modo demo)

---

## Comandos de validação local (PowerShell do VS Code)

```powershell
# Build + Lint
npm run build
npm run lint

# Testes do quiz + regressão
npm run test:quiz
npm run test:client-ip
npm run test:modules-guard
npm run test:modules
npm run test:f3
npm run test:demo
npm run test:demo-data
npm run test:demo-previews
npm run test:demo-clientes

# Commit + Push (Railway redeploy automático)
git add -A
git commit -m "V4 quiz-diagnostico + demo no sandbox"
git push
```

---

## Notas técnicas importantes

- **Case-insensitive no Windows**: `QuizDiagnostico.tsx` renomeado para `QuizDiagnosticoUI.tsx` para evitar conflito com `quizDiagnostico.ts` no Vite
- **Sandbox 100% client-side**: usa `localStorage` keys `robo_vendas_business` e `nech_sandbox_leads_<id>` — não toca Supabase
- **Rota de entrada do app**: `/` (raiz) — `AppLayout` detecta `sandboxBusinessConfig` sem `authAccessToken` e renderiza modo Sandbox
- **Seletor de empresa no AppLayout**: opção `__sandbox__` ("Voltar ao Sandbox Local") já existe e funciona
- **Não remover**: landing original, seletor de setor, prévias, lista de módulos — apenas reorganizados em estados

---

## Checklist de validação pós-deploy

- [ ] `/demonstracao` carrega tela de boas-vindas
- [ ] "Começar diagnóstico" abre Quiz (P1: setor pré-selecionado = URL `?setor=`)
- [ ] P1-P4 navegam com Voltar/Avançar (Avançar desabilitado até selecionar opção obrigatória)
- [ ] Resultado mostra resumo, módulos, explicação por aba com sub-abas reais
- [ ] "Entrar na demonstração" → redireciona para `/` em modo Sandbox
- [ ] Header do app mostra "Nech Flow · Modo Demonstrativo"
- [ ] Seletor de empresa mostra o negócio demo escolhido (ex.: "Odontologia Demo (Odontologia)")
- [ ] Dados de exemplo aparecem nas telas (Clientes, Agenda, Vendas, Mensagens, Financeiro, IA)
- [ ] Faixa amarela "Demonstração: somente visualização. Nada é gravado." visível
- [ ] Botão "Voltar ao Sandbox Local" no seletor funciona
- [ ] Refazer diagnóstico (botão no resultado) volta ao Quiz limpo
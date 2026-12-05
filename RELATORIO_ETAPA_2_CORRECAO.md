# Relatório de Correção - Etapa 2 (Componentes-base do tema)

**Data:** 05/12/2026  
**Commit base:** fb46f2e (ETAPA 2: componentes-base do tema)  
**Branch:** main

---

## Resumo das Correções

| Componente | Status | Evidência |
|------------|--------|-----------|
| **Modal.tsx** | ✅ FEITO | Correção completa do bug grave de foco/overflow |
| **Tabs.tsx** | ✅ FEITO | Fidelidade ao protótipo (gap-27px, min-h-45px, pb-4, text-11px, border-b-3px indigo-700) |
| **Button.tsx** | ✅ FEITO | Variante danger: bg-red-50 text-red-700 border-red-200 (não vermelho sólido) |
| **Table.tsx** | ✅ FEITO | Removido role="grid"; texto 12-13px; cabeçalho lowercase |
| **tests/uiBase.test.tsx** | ✅ FEITO | 10 novos testes de validação de código-fonte (total: 147 testes passam) |

---

## Detalhes por Componente

### 1. Modal.tsx — BUG GRAVE CORRIGIDO

**Problema original:** O `useEffect` dependia de `handleKeyDown`, que dependia de `onClose`. Com `onClose` inline (`onClose={() => setOpen(false)}`), o efeito rodava a cada atualização do pai, refazia foco no primeiro botão (quem digitava num input perdia o foco a cada letra), regravava `previousActiveElement` com elemento de dentro do modal e mexia no `overflow`.

**Correções aplicadas (conforme visual-teste/src/components/ui/custom/Modal.tsx):**

| Item | Implementação |
|------|---------------|
| **a. Refs para onClose/closeOnEscape** | `onCloseRef` e `closeOnEscapeRef` atualizadas em efeitos próprios; listener usa as refs |
| **b. Efeito principal SÓ `[isOpen]`** | Abre: guarda `document.activeElement`, guarda `body.style.overflow`, põe `hidden`, adiciona **UM** listener keydown, foca primeiro focável (usa `autoFocus`/`[autofocus]` se existir, senão primeiro focável) **uma única vez** com `requestAnimationFrame`; Cleanup/fechamento: remove listener, restaura overflow salvo, devolve foco ao elemento guardado (se ainda no documento) |
| **c. isOpen=false na montagem** | Ramo `if (!isOpen) return;` **antes** de tocar em `body.style.overflow` ou foco |
| **d. Sem setTimeout** | Foco dentro do efeito com `requestAnimationFrame` + cancelamento no cleanup |
| **e. IDs únicos** | `useId()` para título (`aria-labelledby`) e descrição (`aria-describedby`) — nunca `id="modal-title"` fixo |
| **f. ARIA no painel** | `role="dialog"` e `aria-modal="true"` no painel (não no wrapper com overlay); trava de foco com Tab ignora desabilitados, hidden, tabindex=-1 |

### 2. Tabs.tsx — Fidelidade ao Protótipo

**Referência:** `.tabs/.tab` em visual-teste/src/styles.css (~linha 223)

| Propriedade | Valor Implementado |
|-------------|---------------------|
| Container | `flex gap-[27px] border-b border-gray-200` |
| Margin-bottom opcional | Prop `withMarginBottom` → `mb-[25px]` |
| Aba (base) | Sem fundo, `min-h-[45px] pb-4 text-[11px] font-medium`, `border-b-[3px] transparent` |
| Aba ativa | `text-indigo-700` + `border-b-[3px] bg-indigo-700` |
| Aba hover | `text-gray-700` (mais escuro) |
| Acessibilidade | `role="tablist/tab"`, `aria-selected`, setas/Home/End |
| `aria-label` do tablist | Prop opcional `ariaLabel` (padrão "Abas") — não fixo |

### 3. Button.tsx — Variante Danger

**Referência:** `.button-danger` do protótipo

| Propriedade | Valor Implementado |
|-------------|---------------------|
| Fundo | `bg-red-50` (vermelho suave ~ red-600/12%) |
| Texto | `text-red-700` |
| Borda | `border border-red-200` (sutil) |
| Hover | `hover:bg-red-100 hover:border-red-300` |
| Active | `active:bg-red-200` |
| **NÃO usa** | `bg-red-600 text-white` (vermelho sólido) |
| Padding | `py-[9px] px-4` (md) / `px-3` (sm) — alinhado ao `.button` do protótipo |
| Gap | `gap-2` |

### 4. Table.tsx — Tabela Comum

| Correção | Implementação |
|----------|---------------|
| `role="grid"` | **Removido** (era tabela comum) |
| Texto base | `text-[13px]` |
| Cabeçalho | `text-[12px] lowercase font-medium text-gray-600` |
| Linhas | `text-[13px] text-gray-900` |

---

## Testes Adicionados (tests/uiBase.test.tsx)

### Modal.tsx (5 testes de código-fonte)
- ✅ Não contém `"setTimeout"`
- ✅ Não contém `id="modal-title"` fixo
- ✅ Usa `useId()` para IDs de acessibilidade
- ✅ Efeito principal depende **SOMENTE** de `[isOpen]` (não lista `onClose` nem `handleKeyDown` nas deps)
- ✅ Não toca em `body.style.overflow` nem foco quando `isOpen=false` na montagem

### Tabs.tsx (1 teste de renderização)
- ✅ Com 3 itens renderiza `role="tab"` com `aria-selected` só na ativa e gap de 27px

### Button.tsx — Variante Danger (2 testes)
- ✅ Não contém `"bg-red-600 text-white"` (vermelho sólido)
- ✅ Usa fundo suave (`bg-red-50`), texto `red-700`, borda sutil (`border-red-200`)

### Table.tsx (2 testes)
- ✅ Não contém `role="grid"` no HTML renderizado
- ✅ Usa texto base 12–13px e cabeçalho `lowercase`/menor

**Total de testes:** 147 (137 originais + 10 novos) — **TODOS PASSAM**

---

## Verificações Obrigatórias

| Comando | Resultado |
|---------|-----------|
| `npm run lint` | ✅ 0 erros |
| `npm run build` | ✅ Sucesso |
| `npm run test:ui-base` | ✅ 147/147 passam |
| `npm run test:access` | ✅ 72/72 passam |
| `npm run test:demo-session` | ✅ 43/43 passam |
| `npm run test:demo-d4` | ✅ 34/34 passam |
| `npm run test:demo-d41` | ✅ 26/26 passam |
| `npm run test:modules` | ✅ 16/16 passam |
| `npm run test:verticals` | ✅ 11/11 passam |
| `grep -rnE "ui/custom" src --include=*.ts --include=*.tsx \| grep -v "^src/components/ui/custom/"` | ✅ **Vazio** (nenhuma tela usa esses componentes) |

---

## ⚠️ O que NÃO foi verificado (sem jsdom/navegador)

> **O comportamento real do Modal (foco, Esc, trava de rolagem, devolve foco, clique fora) continua NÃO verificado em navegador.**  
> Estes testes validam apenas a renderização estática, presença de atributos ARIA, estrutura do código-fonte e classes Tailwind. O comportamento dinâmico (focus trap, restauração de scroll, keydown Escape, clique no overlay) **não foi executado em ambiente de navegador real**.

---

## Arquivos Modificados

```
src/components/ui/custom/Modal.tsx
src/components/ui/custom/Tabs.tsx
src/components/ui/custom/Button.tsx
src/components/ui/custom/Table.tsx
tests/uiBase.test.tsx
```

---

## Próximos Passos (fora do escopo desta correção)

- [ ] Testes manuais em navegador do Modal (abrir/fechar, Esc, Tab, clique fora, input dentro do modal)
- [ ] Integração dos componentes nas telas (quando solicitado)
- [ ] Testes E2E com Playwright/Cypress para comportamento real do Modal
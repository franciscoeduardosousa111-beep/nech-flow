# Relatório Etapa 5a-3 — Plataforma: botões e etiquetas das outras abas

## 1. RETOMADA (estado do git antes de codar)

| Comando | Resultado |
|---------|-----------|
| `git status` | working tree clean |
| `git diff --stat` | (vazio) |
| `git ls-files --others --exclude-standard` | (vazio) |

**Tabela FEITO / PARCIAL / NÃO FEITO** — tudo NÃO FEITO no início.

---

## 2. O que foi feito (item a item, antes → depois)

### 2.1 Avisos de acesso (linhas ~1078–1112)
| Item | Antes | Depois |
|------|-------|--------|
| "Ver demonstração da Plataforma" (header) | `<Button variant={useDemoMode ? 'default' : 'primary'} onClick={() => setUseDemoMode((v) => !v)}>` | `<Button variant="primary" onClick={() => setUseDemoMode(true)}>` |
| "Ver demonstração da Plataforma" (caixa âmbar) | `<button className="rounded-xl bg-indigo-600 px-4 py-2.5 ...">` | `<Button variant="primary" onClick={() => setUseDemoMode(true)}>` |
| "Ver Configuração de Acesso" (caixa âmbar) | `<button className="rounded-xl border border-amber-300 bg-white px-4 py-2.5 ...">` | `<Button variant="default" onClick={onGoToLogin}>` |
| "Ir para Tela de Login" (sem perfil) | `<button className="rounded-xl bg-indigo-600 px-4 py-2.5 ...">` | `<Button variant="primary" onClick={onGoToLogin}>` |

### 2.2 Cartão "Inspeção Individual" (linha ~1438)
| Item | Antes | Depois |
|------|-------|--------|
| "Fechar" | `<button className="text-xs text-gray-500 hover:text-gray-800 cursor-pointer">` | `<Button variant="ghost" size="sm" onClick={() => setSelectedDetail(null)}>` |

### 2.3 Aba "Planos e pagamentos" (`subTab === 'commercial'`, linha ~1581)
| Item | Antes | Depois |
|------|-------|--------|
| "Salvar valor" | `<button className="cursor-pointer rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">` | `<Button variant="primary" size="sm" disabled={savingPriceKey === row.module_key} onClick={...}>` |
| "Registrar Pagamento" | `<button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer">` | `<Button type="submit" variant="primary">` |

> O `onClick` do "Salvar valor" e o `disabled` foram mantidos **caractere por caractere**.

### 2.4 Aba "Suporte" (`subTab === 'support'`, linha ~1756)
| Item | Antes | Depois |
|------|-------|--------|
| Etiqueta de situação (Resolvido / Em atendimento / Aberto) | `<span className="rounded-full px-2.5 py-0.5 font-semibold ${cor}">` | `<Badge tone={status === 'resolved' ? 'success' : status === 'in_progress' ? 'info' : 'warning'}>` |
| "Responder" | `<button className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer">` | `<Button variant="default" size="sm" onClick={...}>` |
| "Enviar" | `<button className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 cursor-pointer">` | `<Button variant="primary" size="sm" onClick={() => handleReplySupport(req.id)}>` |

### 2.5 Aba "Interessados da demonstração" (`subTab === 'demo_leads'`, linha ~1844)
| Item | Antes | Depois |
|------|-------|--------|
| "Tentar novamente" | `<button className="ml-3 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50">` | `<Button variant="default" size="sm" onClick={loadDemoLeads} className="ml-3">` |
| "Copiar" | `<button className="inline-flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50" title="Copiar mensagem">` | `<Button variant="default" size="sm" title="Copiar mensagem" onClick={...}><span>📋</span><span>Copiar</span></Button>` |
| Chips de módulos recomendados | `<span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-medium text-indigo-700">` | `<Badge tone="brand">{mod}</Badge>` |

> O botão "WhatsApp" (verde, `bg-green-600`) e o `<select>` de situação do lead **não foram mexidos**.

### 2.6 Cabeçalho do cartão "Empresas Clientes, Limites e Status" (aba Empresas)
| Item | Antes | Depois |
|------|-------|--------|
| `div` do cabeçalho | `className="flex items-center justify-between border-b border-gray-100 px-6 py-5"` | `className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-6 py-5"` |

---

## 3. Não verificado
- **Você não roda nada.** Nenhum comando de lint, build ou teste foi executado pelo assistente.
- A validação visual no navegador não foi feita.

---

## 4. Arquivos alterados / criados

| Arquivo | Tipo |
|---------|------|
| `src/components/CentralAdminPanel.tsx` | alterado |
| `tests/platformTabs.test.tsx` | criado (novo) |
| `package.json` | alterado (linha `"test:platform-tabs"` adicionada) |
| `RELATORIO_ETAPA_5A3.md` | criado (este arquivo) |

---

## 5. Dúvidas ou desvios
- Nenhum desvio do escopo solicitado.
- Todos os handlers, estados, `fetch` e permissões foram mantidos intactos.
- Os ícones `Check`, `Edit3`, `X` do `lucide-react` continuam em uso (formulário de edição de empresa), então **não foram removidos** do import.

---

## 6. Comandos para a EMYLLE rodar (um por linha)

```bash
npm run lint
npm run test:platform-tabs
npm run test:platform-companies
npm run test:platform-shell
npm run test:module-prices
npm run test:access
npm run test:ui-base
npm run build
```

---

## 7. Próximos passos (se todos passarem)
```bash
git add package.json src/components/CentralAdminPanel.tsx tests/platformTabs.test.tsx RELATORIO_ETAPA_5A3.md
git commit -m "Etapa 5a-3: botoes das outras abas da Plataforma"
git push
```
Depois envie o relatório e o resultado dos comandos para a revisora.
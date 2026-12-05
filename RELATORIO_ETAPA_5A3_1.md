# Etapa 5a-3.1 — Correção da 5a-3

1. Botão do cabeçalho "Ver demonstração / Fechar Demonstração" (≈ linha 774) restaurado ao original:
   `variant={useDemoMode ? 'default' : 'primary'}`, `onClick={() => setUseDemoMode((v) => !v)}`, texto alternando.
   Os botões das caixas de aviso continuam com `setUseDemoMode(true)`.
2. Chips de módulos (≈ linha 1895): `<span key={mod}><Badge tone="brand">…</Badge></span>` (o Badge não aceita `key`; erro TS2322 resolvido).
3. `tests/platformTabs.test.tsx`: novo teste exigindo `setUseDemoMode((v) => !v)` e `Fechar Demonstração`.

Conferido: comparando com antes da 5a-3, nenhum onClick/disabled/fetch foi alterado além do item 1 (restaurado).
Rodado: lint (sem erros), test:platform-tabs 9/9, platform-companies 29/29, platform-shell 24/24, module-prices 16/16, access 72/72, ui-base 154/154, build OK.

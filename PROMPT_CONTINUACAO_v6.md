# PROMPT_CONTINUACAO_v6.md — Fase 3 da página /demonstracao

> **Contexto:** Fase 2 concluída. A página `/demonstracao` agora mostra "Veja como fica na prática" com clientes, agenda (quando o setor tem), financeiro e estoque com selo "Exemplo fictício". Testes `npm run test:demo-data` passando.

---

## Objetivo da Fase 3: prévias dos demais módulos

Adicionar, **abaixo da seção "Veja como fica na prática"**, prévias visuais (somente leitura, mesmo estilo de cartão) para os módulos:
- **Vendas / Kanban** — quadro com 3 colunas e 2 cards por coluna
- **Mensagens** — lista de 3 conversas com última mensagem e horário
- **Estoque** — já mostrado no financeiro, mas aqui prévia dedicada com 5 itens
- **IA (Atendente)** — card demonstrando uma interação simulada (pergunta → resposta)

### Regras
1. **Dados fixos em `src/demo/sampleData.ts`** — estenda `SectorSampleData` com `vendas`, `mensagens`, `ia` (opcional por setor). Use vocabulário do setor (ex.: Restaurante = "Pedidos" no Kanban; Serviços = "Ordens de serviço").
2. **Novo componente `src/demo/DemoModulePreviews.tsx`** — recebe `setor` e renderiza só os módulos que o setor tem (`temModulo`). Loja não tem Agenda; Psicologia não tem Vendas.
3. **Cada cartão tem selo "Exemplo fictício"**. Mobile-first, acessível (listas semânticas, nada só por cor).
4. **Alterar `src/routes/demonstracao.tsx`** — importar e renderizar `<DemoModulePreviews setor={selectedSector} />` **abaixo** do `<DemoPreview />`.
5. **Testes em `tests/demoModulePreviews.test.ts`** + script `test:demo-previews` no package.json.
6. **Varredura de segurança** nos arquivos novos: sem `fetch(`, `localStorage`, `sessionStorage`, `useSession`, `/api/`, `document.cookie`, nem `"R$"` no código-fonte.
7. **Não mexa no que já funciona** (Fase 1 e 2).

### Estrutura de dados sugerida (em sampleData.ts)

```ts
interface VendaExemplo {
  id: string;
  titulo: string;        // ex.: "Clareamento dental"
  valorCentavos: number;
  etapa: 'novo' | 'qualificado' | 'proposta' | 'fechado';
  cliente: string;
}

interface MensagemExemplo {
  id: string;
  cliente: string;
  ultimaMensagem: string;
  hora: string;          // "Hoje 14:30" ou "Amanhã 09:00"
  lida: boolean;
}

interface IAExemplo {
  pergunta: string;
  resposta: string;
}
```

### Roteiro de teste manual (inclua na entrega)

1. Janela anônima `localhost:3000/demonstracao`: aparecem as 4 novas seções abaixo de "Veja como fica na prática"?
2. Troque pelos 10 setores: Vendas some em Psicologia; Agenda some em Loja; vocabulário muda (Pedidos, Ordens de serviço, etc.)?
3. Cada cartão tem selo "Exemplo fictício".
4. Mobile: nada cortado, sem rolagem lateral.
5. Aba Rede (F2): zero chamadas de API.
6. `npm run lint`, `npm run build`, `npm run test:demo`, `npm run test:demo-data`, `npm run test:demo-previews`, `npm run test:verticals`, `npm run test:modules`, `npm run test:modules-guard` — todos passam (exceto test:verticals que já falhava antes).

### Entrega Fase 3
- Zip só com arquivos novos/alterados + `PROMPT_CONTINUACAO_v7.md` (Fase 4: botão "Quero testar no meu negócio" → lead capture).
- Lista final de comandos PowerShell para a Emylle.
- Seção "Verificado" / "Não verificado".
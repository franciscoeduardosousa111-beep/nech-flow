# Checklist de Lançamento — Nech Flow (nech-flow.up.railway.app)

> Use este checklist **no site já no ar** (produção Railway).  
> Marque `[x]` quando conferir. Se algo falhar, **não lance** — reporte aqui.

---

## 1. Saúde e Demo

- [ ] **`/api/health` responde `{"status":"ok"}`** (GET, sem login)
- [ ] **`/demonstracao` carrega** (tela de boas-vindas "Nech Flow · Descubra quais módulos...")
- [ ] **Quiz roda 4 perguntas** → mostra resultado com módulos recomendados
- [ ] **Na tela de resultado**: clica **"Quero isso no meu negócio"** → abre formulário de lead
- [ ] **Envia lead válido** (nome, WhatsApp, consent=true) → aparece mensagem "Interesse registrado! Obrigado, {nome}. Nossa equipe vai te chamar no WhatsApp {whatsapp} em breve para conversar sobre o Nech Flow."
- [ ] **Preenche resultado** → clica **"Entrar na demonstração"** → abre Sandbox Local (dados fictícios, selo "Exemplo fictício")
- [ ] **Lead aparece em `/plataforma`** (logado como SuperAdmin) → lista "Leads da Demonstração"

---

## 2. Autenticação e Acesso

- [ ] **Login** com e-mail/senha cadastrados → entra no app
- [ ] **Logout** → volta para tela de login
- [ ] **Sem login** → `/api/companies/...` retorna 401
- [ ] **Empresa errada** (outro `company_id`) → 403 em rotas da empresa

---

## 3. Fluxo Principal (Empresa Comum)

> Entre como **admin** de uma empresa real (não SuperAdmin, não demo).

- [ ] **Criar cliente** → nome, telefone, e-mail → salva e aparece na lista
- [ ] **Agendar** → cliente + profissional + data/hora + serviço → aparece na Agenda (Dia/Semana/Mês)
- [ ] **WhatsApp** → botão "Confirmar no WhatsApp" **só abre** `wa.me/...` ao clicar (não envia sozinho)
- [ ] **Módulo desligado some do menu** (ex.: desligar "Vendas" → "Vendas" some da lateral; religar → volta)

---

## 4. Módulos Específicos (spot-check)

| Módulo | Ação rápida | Esperado |
|--------|-------------|----------|
| **Clientes** | Criar + editar + arquivar | Nome obrigatório, telefone normaliza (55+DDD+9d), CPF valida dígitos |
| **Agenda** | Criar agendamento + mudar status | Status: agendado → confirmado → realizado/cancelado; "Confirmar no WhatsApp" abre link |
| **Financeiro** | Lançar receita/despesa + fechar caixa | Valores em centavos (inteiro), saldo = pagos - cancelados, abertura/fechamento de caixa |
| **Estoque** | Criar item + entrada/saída | Quantidade inteira, aviso "Estoque baixo" em texto (não só cor) |
| **Vendas (Kanban)** | Mover card entre colunas | 4 colunas (Frio/Morno/Quente/Pronto), drag-and-drop, vocabulário da vertical |
| **Mensagens (Inbox)** | Assumir conversa + responder | "Assumir" trava para IA, "Liberar para IA" devolve, "Encerrar" bloqueia edição |
| **IA** | Configurar base de conhecimento | Tópicos + conteúdo salvos, resposta simulada no Sandbox |
| **Documentos** | Criar modelo + gerar PDF | "Assinado" bloqueia edição (guarda `Document Signing Guard`) |
| **Questionários** | Criar modelo + aplicar | Tipos: texto / sim-não-não-sei; respostas validadas |
| **Fotos** | Upload antes/depois | Aceita JPG/PNG/WebP ≤ 5MB, agrupa por "grupo" |
| **Orçamentos** | Criar + itens + aprovar/rejeitar | Itens com preço/custo em centavos, regiões (odontograma, etc.) |
| **Catálogo/Tabelas** | Tabela de preço + cliente | Preço da tabela vence preço base; marginal calculada |

---

## 5. SuperAdmin (`/plataforma`)

- [ ] **Visão geral** → lista empresas, status, plano
- [ ] **Trocar plano** de empresa → reflete no limite de módulos/IA
- [ ] **Preços de módulos** → edita (R$), só SuperAdmin vê
- [ ] **Leads da Demonstração** → vê leads do `/demonstracao`, muda status (novo/contactado/ganho/perdido)
- [ ] **Suporte** → vê tickets, responde

---

## 6. Segurança e LGPD (spot-check)

- [ ] **Anonimizar cliente** (LGPD) → apaga dados pessoais, mantém IDs para integridade
- [ ] **Documento assinado** → não deixa editar (tela + API bloqueiam)
- [ ] **Rate limit** → 5 requisições rápidas em `/api/public/demo-lead` → 429
- [ ] **Origem não autorizada** → POST de outro domínio → 403

---

## 7. Mobile / Responsivo

- [ ] **Menu lateral** abre/fecha no hambúrguer
- [ ] **Kanban** tem scroll horizontal (`overflow-x-auto`)
- [ ] **Tabelas** (financeiro, estoque) scrollam horizontal
- [ ] **Formulários** cabem na tela (sem zoom forçado)

---

## 8. Pós-Lançamento (primeiros 30 min)

- [ ] **Logs Railway** sem erros 5xx
- [ ] **Supabase** → painel → autenticação → usuários ativos
- [ ] **Webhook WhatsApp** (se configurado) → testa mensagem de entrada → cria conversa na Inbox
- [ ] **Backup** → confirma que `supabase db dump` ou ponto de restauração existe

---

## Assinatura

> _Conferido por: _______________________  
> _Data/hora: _______________________  
> _Versão deploy: `git rev-parse --short HEAD` = `09be753`_
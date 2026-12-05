# Checklist de Lançamento — Nech Flow (nech-flow.up.railway.app)

> Use este checklist **no site já no ar** (produção Railway).  
> Marque `[x]` quando conferir. Se algo falhar, **não lance**: anote o que viu e avise.  
> Atualizado em 05/12/2026, depois da Etapa 6 (visual novo em todas as telas).

---

## 1. Saúde e acesso de visitante

- [ ] **`/api/health` responde `{"status":"ok"}`** (GET, sem login)
- [ ] **Aba anônima**: abrir `/`, `/clientes`, `/agenda`, `/financeiro`, `/ajustes`, `/plataforma` → **todas vão para `/login`** (visitante não vê menu, topo nem dados)
- [ ] **`/login` abre em tela cheia**, sem menu lateral e sem seletor de empresa de teste
- [ ] **`/demonstracao` abre sem login** (tela de boas-vindas "Nech Flow")
- [ ] **Não existe cadastro público**: a tela de login só tem entrar, "Esqueci minha senha" (texto "fale com o administrador") e "Fazer demonstração gratuita"
- [ ] **Sandbox solto não existe no site no ar** (só o `.env.local` do computador de desenvolvimento liga isso, nunca a Railway)

---

## 2. Demonstração (sem login)

- [ ] **Quiz roda 4 perguntas** → mostra resultado com os módulos recomendados
- [ ] **"Quero isso no meu negócio"** → abre o formulário de interesse
- [ ] **Envia interesse válido** (nome, WhatsApp, consentimento) → aparece a mensagem de agradecimento com o nome e o WhatsApp informados
- [ ] **"Entrar na demonstração"** → abre o app em modo demonstração, com o selo **"Exemplo fictício — nada é salvo"** (dados fictícios; botões de ação desabilitados)
- [ ] **Módulos não recomendados aparecem com cadeado** e abrem a tela de "módulo bloqueado"
- [ ] **No topo da demo**: selo "Dados de exemplo", "Refazer diagnóstico" e "Sair da demonstração"
- [ ] **Ajustes, Canais e integrações e Plataforma não aparecem** no menu da demo
- [ ] **Tocar F5 em cada tela da demo** → continua na demo (não manda para o login)
- [ ] **O interesse aparece em `/plataforma` › Interessados** (logado como superadmin)

---

## 3. Login, sessão e saída

- [ ] **Login** com e-mail e senha de uma empresa → entra no app (superadmin entra em `/plataforma`)
- [ ] **Senha errada** → mensagem clara em português, sem expor detalhe técnico
- [ ] **Conta de empresa suspensa** → não entra; aparece a mensagem de conta sem empresa ativa
- [ ] **F5 em cada tela, logado** → continua logado na mesma tela (não é expulso)
- [ ] **Já logado, abrir `/login`** → vai para o início (superadmin vai para `/plataforma`)
- [ ] **Empresa comum digita `/plataforma`** → vai para o início
- [ ] **Sair** (menu do avatar, no topo) → volta para `/login`; o botão Voltar do navegador não reabre o app
- [ ] **Sem login** → `/api/companies/...` retorna 401
- [ ] **Empresa errada** (outro `company_id`) → 403 nas rotas da empresa

---

## 4. Casca do app (empresa real)

- [ ] **Menu lateral** com os grupos: Início · Relacionamento · Gestão · Inteligência Artificial · Configurações (e **Plataforma** só para superadmin)
- [ ] **Módulo desligado some do menu** (ex.: desligar "Vendas" na Plataforma → some da lateral; religar → volta)
- [ ] **Visualizador** (`company_viewer`) **não vê Financeiro nem Estoque**
- [ ] **Recolher menu** → fica só com ícones; a escolha continua depois do F5
- [ ] **Rodapé do menu**: "Central de ajuda" e o **plano real** da empresa (nada de plano inventado)
- [ ] **Topo**: caminho (breadcrumb), seletor de empresa (superadmin/várias empresas), sino e menu do avatar com "Minha conta" e "Sair"
- [ ] **Celular**: a barra de menus no alto rola de lado e abre todas as telas

---

## 5. Fluxo principal (empresa comum, como administrador)

> Entre como **admin** de uma empresa real (não superadmin, não demonstração).

- [ ] **Criar cliente** → nome, telefone, e-mail → salva e aparece na lista
- [ ] **Agendar** → cliente + profissional + data/hora + serviço → aparece na Agenda (Calendário, com visão Dia/Semana/Mês, e aba Funil)
- [ ] **WhatsApp** → o botão **só abre** `wa.me/...` ao clicar (nunca envia sozinho)
- [ ] **Indicadores** mostram só dados reais da empresa (nada de número inventado)

---

## 6. Módulos (spot-check)

| Módulo | Ação rápida | Esperado |
|--------|-------------|----------|
| **Clientes** | Criar, editar e arquivar; abrir a ficha e trocar de aba | Nome obrigatório, telefone normaliza (55+DDD+9 dígitos), CPF valida dígitos; arquivar não apaga o histórico |
| **Agenda** | Criar agendamento e mudar o status | agendado → confirmado → realizado/cancelado; cancelar pede confirmação |
| **Vendas** | Mover card entre colunas | Colunas por temperatura (frios, mornos, quentes, prontos), vocabulário do setor |
| **Mensagens** | Assumir conversa e responder | "Assumir" trava para a IA, "Liberar para IA" devolve, "Encerrar" bloqueia edição |
| **Financeiro** | Lançar receita/despesa, abrir e fechar caixa, meta de vendas | Valores em centavos (inteiro); só administrador e atendente veem; abrir caixa exige uma conta cadastrada em Ajustes › Contas |
| **Estoque** | Cadastrar produto, dar entrada e saída, ver o histórico | Quantidade inteira; botão Saída desabilitado com saldo zero; só administrador e atendente veem |
| **Atendente IA** | Visão geral, Configuração, Simulador, Objeções, Prompt | As 5 abas navegam; o simulador responde com a base do negócio; a Visão geral mostra só números reais |
| **Canais e integrações** | Abas Site, Webhooks e WhatsApp | Copiar o código do site funciona; a aba WhatsApp é só informativa (envio sempre manual) |
| **Documentos** | Criar modelo em Ajustes › Questionários e gerar o documento na ficha | Documento "Assinado" bloqueia edição (tela e API) |
| **Questionários** | Criar modelo (texto e sim/não/não sei) e aplicar na ficha | Respostas validadas; "Finalizar" pede confirmação |
| **Fotos** | Enviar antes/depois | Aceita JPG/PNG/WebP até 5 MB; agrupa por grupo |
| **Orçamentos** | Criar com itens e aprovar/rejeitar | Preço e custo em centavos |
| **Catálogo e Tabelas de preço** | Cadastrar item, criar tabela, definir preço diferente | Preço da tabela vence o preço base; em branco volta ao preço base; margem calculada |
| **Ajuda** | Abrir a Central de ajuda e buscar | Guias abrem e fecham; busca sem resultado mostra o aviso; visualizador não vê guias de Financeiro e Equipe |

---

## 7. Ajustes (administrador)

- [ ] **Empresa**: editar nome, segmento e horário e salvar → o menu acompanha o segmento novo
- [ ] **Equipe**: trocar papel e desativar/reativar alguém de teste (ninguém é excluído)
- [ ] **Contas**: cadastrar, desativar e reativar (o nome não muda depois de criada)
- [ ] **Atendente e visualizador**: só veem a aba **Empresa**, com os campos só para leitura

---

## 8. Plataforma (`/plataforma`, só superadmin)

- [ ] **Empresas**: lista com status e plano
- [ ] **Nova empresa**: preencher nome, setor, plano, módulos e e-mail do administrador → aparece o cartão **"Empresa criada"** com a senha provisória e o botão "Copiar acesso" (a senha só aparece ali; anote antes de clicar em "Já anotei")
- [ ] **Entrar** com o e-mail e a senha provisória da empresa nova → abre a empresa como administrador
- [ ] **Redefinir senha** de uma empresa → aparece o cartão "Senha redefinida"; a senha antiga deixa de valer
- [ ] **Suspender/Ativar** empresa → empresa suspensa não consegue usar o app
- [ ] **Ligar/desligar módulos** de uma empresa → reflete no menu dela
- [ ] **Trocar plano** e **preço dos módulos** (só superadmin vê)
- [ ] **Interessados da demonstração**: ver os interessados, mudar o status e usar **"Criar empresa"** em um deles → o interessado vira "Convertido"
- [ ] **Suporte**, **Monitoramento** e **Saúde do sistema** abrem sem erro

---

## 9. Segurança e LGPD (spot-check)

- [ ] **Anonimizar contato** (LGPD) → apaga dados pessoais e mantém os ids para integridade
- [ ] **Documento assinado** → não deixa editar (tela e API bloqueiam)
- [ ] **Rate limit** → várias requisições rápidas em `/api/public/demo-lead` → 429
- [ ] **Origem não autorizada** → POST vindo de outro domínio → 403
- [ ] **Nenhuma chave privada no navegador** (nada de `VITE_` com segredo; senha provisória nunca aparece em log)

---

## 10. Celular / responsivo

- [ ] **Barra de menus** do alto rola de lado
- [ ] **Abas** (Ajustes, Atendente IA, Canais, Agenda) rolam de lado sem quebrar
- [ ] **Kanban de Vendas** tem rolagem horizontal
- [ ] **Tabelas** (Financeiro, Estoque, Clientes) rolam de lado
- [ ] **Formulários** cabem na tela, sem zoom forçado

---

## 11. Pós-lançamento (primeiros 30 minutos)

- [ ] **Logs da Railway** sem erros 5xx
- [ ] **Crédito da Railway** conferido (Trial de 30 dias / US$ 5): confirmar o plano pago **antes do primeiro cliente**
- [ ] **Supabase** → painel → autenticação → usuários ativos
- [ ] **Webhook WhatsApp** (se configurado) → testar mensagem de entrada → cria conversa na Inbox
- [ ] **Backup** → confirmar que existe ponto de restauração do banco
- [ ] **Migrations** até a 030 rodadas no Supabase

---

## Ainda não existe (não é falha)

- Troca de senha pelo próprio cliente e "esqueci minha senha" por e-mail (o cliente usa a senha provisória até a Nech redefinir)
- Escolha entre vários administradores ao redefinir senha
- Notificações no sino (o painel só informa que não há avisos)
- Envio de logo da empresa (aparece "Em breve")
- Cadastro público de empresas (só a Nech cria, pela Plataforma)

---

## Assinatura

> _Conferido por: _______________________  
> _Data/hora: _______________________  
> _Resultado: ( ) liberado  ( ) liberado com ressalvas  ( ) não liberar_

# Etapa 5b-1 — Correção da 5b (feita pela revisora, com testes rodados)

A 5b (commit a3331d1) foi publicada com 22 erros no lint e 8 testes falhando. Pior: o formulário "Nova empresa" quebrava ao abrir (`verticalList is not defined`) e a criação de empresa daria erro no servidor (`verticals` sem import). Nada disso aparecia no build.

## Corrigido
1. `src/components/CentralAdminPanel.tsx`: importa `verticalList` e `VerticalKey`; o estado do setor usa o tipo certo.
2. `server/tenantRepository.ts`: importa `verticals`; **cada gravação confere o `{ error }` do Supabase** (antes, falha em perfil/vínculo/exclusão passava em silêncio e o desfazer nunca rodava); `ProvisionError` (e-mail em uso) vira `TenantAccessError` 409 em vez de 500 genérico; `deleteCompany` simplificado (agent_configs tem ON DELETE CASCADE); tipo de retorno de `createCompany` ajustado.
3. `server/newCompany.ts`: narrowing dos erros (`ok === false`); `enabled_modules` ausente = padrão do setor; **gerador de senha reescrito** (a versão antiga podia entregar senha sem maiúscula/número/símbolo em ~1,5% dos casos e sobrescrevia caracteres); import sem uso removido.
4. `tests/newCompany.test.ts`: tipos corrigidos; teste da chave de serviço agora procura LEITURA da chave (o front só cita o NOME da variável num aviso de configuração, que já existia antes); novo teste de conferência dos `throw` e do `ProvisionError`.
5. `tests/newCompanyIntegration.test.ts` (novo) + script `test:new-company-integration`: Supabase falso; sucesso, falha no vínculo desfaz empresa e usuário, e-mail em uso → 409 sem criar empresa. Falha 3/3 no código da a3331d1 e passa 3/3 agora.

## Verificado (rodado)
lint 0 erros · new-company 31/31 · new-company-integration 3/3 · platform-companies 29/29 · platform-tabs 9/9 · platform-shell 24/24 · module-prices 16/16 · modules-guard 20/20 · access 72/72 · ui-base 154/154 · build ok.
Teste jsdom descartável (não incluído): abrir o formulário, escolher setor, enviar, ver o cartão com a senha e limpar em "Já anotei" — passou; no código antigo quebrava com ReferenceError.

## NÃO verificado
Supabase real (criar usuário, perfil, vínculo, login com a senha provisória). Aparência no navegador. Quem testa é a Emylle (ver passos no chat).

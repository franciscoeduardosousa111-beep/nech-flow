/**
 * Lógica pura de mensagens e validações da tela de login.
 * Sem biblioteca de UI, sem fetch, sem storage, sem variáveis de ambiente, sem timers.
 */

export function validarCamposDoLogin(
  email: string,
  senha: string
): { email?: string; senha?: string } {
  const erros: { email?: string; senha?: string } = {};

  // E-mail
  const emailTrim = email.trim();
  if (!emailTrim) {
    erros.email = 'Informe seu e-mail.';
  } else if (emailTrim.length > 200) {
    erros.email = 'Digite um e-mail válido, como voce@empresa.com.br.';
  } else if (!emailTrim.includes('@')) {
    erros.email = 'Digite um e-mail válido, como voce@empresa.com.br.';
  } else {
    const [local, dominio] = emailTrim.split('@');
    if (!local || !dominio || !dominio.includes('.')) {
      erros.email = 'Digite um e-mail válido, como voce@empresa.com.br.';
    }
  }

  // Senha
  if (!senha) {
    erros.senha = 'Informe sua senha.';
  } else if (senha.length < 6) {
    erros.senha = 'A senha precisa ter pelo menos 6 caracteres.';
  } else if (senha.length > 256) {
    erros.senha = 'A senha é longa demais.';
  }

  return erros;
}

export function mensagemDeErroDoLogin(erro: {
  status?: number;
  code?: string;
  rede?: boolean;
}): string {
  // Erro de rede (fetch lançou)
  if (erro.rede === true) {
    return 'Não foi possível conectar. Verifique sua internet e tente de novo.';
  }

  const status = erro.status;
  const code = erro.code;

  // Mapa exato de códigos/status para mensagens amigáveis
  if (code === 'INVALID_CREDENTIALS' || status === 401) {
    return 'E-mail ou senha incorretos. Confira e tente de novo.';
  }
  if (code === 'ACCOUNT_INACTIVE' || status === 403) {
    return 'Esta conta está desativada. Fale com o administrador.';
  }
  if (code === 'SUPABASE_AUTH_NOT_CONFIGURED' || status === 503) {
    return MENSAGEM_LOGIN_INDISPONIVEL;
  }
  if (status === 429) {
    return 'Muitas tentativas. Aguarde um minuto e tente de novo.';
  }
  if (code === 'INVALID_EMAIL' || code === 'INVALID_PASSWORD') {
    return 'Confira o e-mail e a senha digitados.';
  }

  // Qualquer outro erro
  return 'Não foi possível entrar agora. Tente novamente em instantes.';
}

export function contaSemEmpresaAtiva(profile: {
  globalRole: string;
  memberships: Array<{ isActive: boolean }>;
}): boolean {
  // Superadmin não precisa de empresa
  if (profile.globalRole === 'superadmin_nech') {
    return false;
  }
  // Verifica se há alguma empresa ativa
  return !profile.memberships.some((m) => m.isActive === true);
}

export const MENSAGEM_SEM_EMPRESA_ATIVA =
  'Sua conta não está vinculada a nenhuma empresa ativa. Fale com o administrador.';

export const MENSAGEM_LOGIN_INDISPONIVEL =
  'O login está indisponível no momento. Tente novamente em alguns minutos ou fale com o administrador.';
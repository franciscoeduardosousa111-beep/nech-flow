import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Activity, ArrowRight, AlertTriangle } from 'lucide-react';
import { Input } from '../ui/custom/Input';
import { Button } from '../ui/custom/Button';
import { Modal } from '../ui/custom/Modal';
import {
  validarCamposDoLogin,
  mensagemDeErroDoLogin,
  contaSemEmpresaAtiva,
  MENSAGEM_SEM_EMPRESA_ATIVA,
  MENSAGEM_LOGIN_INDISPONIVEL,
} from '../../app/loginMessages';
import type { AuthSessionProfile } from '../../types';

interface LoginFormProps {
  configured: boolean | null;
  onLoginSuccess: (token: string, profile: AuthSessionProfile, expiresAt?: number | null) => void;
  onGoToDemo: () => void;
}

export function LoginForm({ configured, onLoginSuccess, onGoToDemo }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showRecuperarModal, setShowRecuperarModal] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [senhaError, setSenhaError] = useState<string | null>(null);
  // Pedido de foco: o campo só pode receber foco depois de reabilitado (fim do envio)
  const [pedidoDeFoco, setPedidoDeFoco] = useState<{ campo: 'email' | 'senha'; n: number } | null>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const senhaInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!pedidoDeFoco || isSubmitting) return;
    (pedidoDeFoco.campo === 'email' ? emailInputRef : senhaInputRef).current?.focus();
  }, [pedidoDeFoco, isSubmitting]);

  const pedirFoco = (campo: 'email' | 'senha') =>
    setPedidoDeFoco((anterior) => ({ campo, n: (anterior?.n ?? 0) + 1 }));

  const handleEmailChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    setEmailError(null);
    setSubmitError(null);
  }, []);

  const handleSenhaChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSenha(e.target.value);
    setSenhaError(null);
    setSubmitError(null);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Prevenir envio duplo
    if (isSubmitting) return;

    // Limpar erros anteriores
    setEmailError(null);
    setSenhaError(null);
    setSubmitError(null);

    // Validação client-side
    const erros = validarCamposDoLogin(email, senha);
    if (erros.email || erros.senha) {
      setEmailError(erros.email ?? null);
      setSenhaError(erros.senha ?? null);

      // Focar o primeiro campo inválido
      pedirFoco(erros.email ? 'email' : 'senha');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password: senha }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const msg = mensagemDeErroDoLogin({ status: response.status, code: data?.code });
        setSubmitError(msg);
        setSenha('');
        pedirFoco('senha');
        return;
      }

      if (!data.accessToken || !data.profile) {
        setSubmitError('Não foi possível entrar agora. Tente novamente em instantes.');
        setSenha('');
        pedirFoco('senha');
        return;
      }

      // Verificar se a conta tem empresa ativa (exceto superadmin)
      if (contaSemEmpresaAtiva(data.profile)) {
        // Limpar cookie chamando logout (sem token, ignorar erros)
        await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
        setSenha('');
        setSubmitError(MENSAGEM_SEM_EMPRESA_ATIVA);
        pedirFoco('senha');
        return;
      }

      // Sucesso - limpar senha e chamar callback
      setSenha('');
      onLoginSuccess(data.accessToken, data.profile, data.expiresAt ?? null);
    } catch {
      // Erro de rede (fetch lançou)
      const msg = mensagemDeErroDoLogin({ rede: true });
      setSubmitError(msg);
      setSenha('');
      pedirFoco('senha');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isDisabled = configured === false;

  return (
    <div className="min-h-screen grid place-items-center p-[30px] bg-gray-50">
      <div className="w-[min(380px,100%)]">
        {/* Marca no topo */}
        <div className="mb-[50px]">
          <div className="flex items-center gap-3">
            <div className="flex h-[35px] w-[35px] shrink-0 items-center justify-center rounded-[12px] bg-highlight text-highlight-foreground">
              <Activity className="h-5 w-5" strokeWidth={2.5} />
            </div>
            <span className="font-display text-[26px] font-semibold text-gray-900">Nech Flow</span>
          </div>
        </div>

        {/* Título e subtítulo */}
        <h1 className="font-display text-[32px] font-semibold text-gray-900">Bom ter você por aqui.</h1>
        <p className="mt-2 text-sm text-gray-500">Entre e acompanhe o próximo capítulo do seu negócio.</p>

        {/* Aviso quando configured === false */}
        {configured === false && (
          <div
            className="mt-6 rounded-xl border border-amber-200 bg-amber-50/80 p-4"
            role="alert"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="space-y-1.5 text-xs text-amber-950">
                <p className="text-sm font-semibold">{MENSAGEM_LOGIN_INDISPONIVEL}</p>
              </div>
            </div>
          </div>
        )}

        {/* Formulário */}
        <form onSubmit={handleSubmit} noValidate className="mt-[30px] grid gap-5">
          {submitError && (
            <div
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700"
              role="alert"
              aria-live="assertive"
            >
              {submitError}
            </div>
          )}

          <div>
            <Input
              ref={emailInputRef}
              label="E-mail"
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="voce@empresa.com.br"
              value={email}
              onChange={handleEmailChange}
              error={emailError ?? undefined}
              disabled={isDisabled || isSubmitting}
              required
            />
          </div>

          <div>
            <Input
              ref={senhaInputRef}
              label="Senha"
              id="login-senha"
              type="password"
              autoComplete="current-password"
              placeholder="Sua senha"
              value={senha}
              onChange={handleSenhaChange}
              error={senhaError ?? undefined}
              disabled={isDisabled || isSubmitting}
              required
            />
          </div>

          {/* Botão "Esqueci minha senha" - ghost */}
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => setShowRecuperarModal(true)}
            disabled={isSubmitting}
          >
            Esqueci minha senha
          </Button>

          {/* Botão "Entrar" - primário */}
          <Button
            type="submit"
            variant="primary"
            className="w-full"
            isLoading={isSubmitting}
            disabled={isDisabled || isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? 'Entrando…' : 'Entrar'}
            {!isSubmitting && <ArrowRight className="h-4 w-4" />}
          </Button>

          {/* Separador discreto */}
          <div className="relative my-2">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-gray-50 px-2 text-gray-400">ou</span>
            </div>
          </div>

          {/* Botão "Fazer demonstração gratuita" - default */}
          <Button
            type="button"
            variant="default"
            className="w-full"
            onClick={onGoToDemo}
            disabled={isSubmitting}
          >
            Fazer demonstração gratuita
          </Button>
        </form>

        {/* Rodapé */}
        <p className="text-[10px] text-gray-500 text-center mt-7">Nech Flow</p>

        {/* Modal "Recuperar senha" */}
        <Modal
          isOpen={showRecuperarModal}
          onClose={() => setShowRecuperarModal(false)}
          title="Recuperar senha"
        >
          <p className="text-sm text-gray-600">
            Por segurança, a recuperação de senha é feita pelo administrador do sistema. Fale com ele e
            peça uma nova senha.
          </p>
          <div className="mt-6 flex justify-end">
            <Button variant="primary" onClick={() => setShowRecuperarModal(false)}>
              Entendi
            </Button>
          </div>
        </Modal>
      </div>
    </div>
  );
}
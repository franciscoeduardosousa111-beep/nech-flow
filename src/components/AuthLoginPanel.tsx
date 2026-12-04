import React, { useState } from 'react';
import {
  Activity,
  LogOut,
  ShieldCheck,
  Building2,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  KeyRound,
  UserCheck,
  Eye,
  Headphones,
  Crown,
} from 'lucide-react';
import { AuthSessionProfile, AuthStatusInfo } from '../types';

interface AuthLoginPanelProps {
  authStatus: AuthStatusInfo | null;
  sessionProfile: AuthSessionProfile | null;
  activeCompanyId: string | null;
  onLoginSuccess: (accessToken: string, profile: AuthSessionProfile, expiresAt?: number | null) => void;
  onLogout: () => void;
  onSelectCompanyWorkspace: (companyId: string) => void;
  onOpenCentralPanel: () => void;
  onReturnToSandbox: () => void;
}

const ROLE_DESCRIPTIONS = [
  {
    id: 'superadmin_nech',
    title: 'SuperAdmin Nech Flow',
    scope: 'Plataforma Central',
    icon: Crown,
    description:
      'Administra todas as empresas cadastradas, cria e suspende contas, acompanha indicadores gerais e audita logs técnicos.',
  },
  {
    id: 'company_admin',
    title: 'Administrador da Empresa',
    scope: 'Espaço da Empresa',
    icon: ShieldCheck,
    description:
      'Configura a base de conhecimento, regras do atendente, equipe, canais e webhooks apenas da sua própria empresa.',
  },
  {
    id: 'company_agent',
    title: 'Atendente',
    scope: 'Operação Comercial',
    icon: Headphones,
    description:
      'Opera o atendimento, qualifica leads e conduz transferências humanas somente dentro da empresa vinculada.',
  },
  {
    id: 'company_viewer',
    title: 'Visualizador',
    scope: 'Somente Leitura',
    icon: Eye,
    description:
      'Consulta leads, conversas e configurações públicas da própria empresa sem permissão de alterar dados ou ver segredos.',
  },
];

export function AuthLoginPanel({
  authStatus,
  sessionProfile,
  activeCompanyId,
  onLoginSuccess,
  onLogout,
  onSelectCompanyWorkspace,
  onOpenCentralPanel,
  onReturnToSandbox,
}: AuthLoginPanelProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isConfigured = Boolean(authStatus?.configured);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfigured || isSubmitting) return;
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || 'Não foi possível autenticar sua conta.');
      }

      if (!data.accessToken || !data.profile) {
        throw new Error('Resposta de sessão incompleta do servidor.');
      }

      setPassword('');
      onLoginSuccess(data.accessToken, data.profile, data.expiresAt ?? null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao realizar login.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const roleLabel = (role: string) => {
    if (role === 'superadmin_nech') return 'SuperAdmin Nech Flow';
    if (role === 'company_admin') return 'Administrador da empresa';
    if (role === 'company_agent') return 'Atendente';
    return 'Visualizador';
  };

  const inputClass =
    'w-full rounded-xl border border-gray-300 bg-white px-3.5 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:bg-gray-100 disabled:text-gray-400';

  return (
    <div className="mx-auto w-full max-w-md space-y-5 py-2 sm:py-6">
      <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
            <Activity className="h-5 w-5" strokeWidth={2.5} />
          </div>
          <span className="font-display text-xl font-semibold text-gray-900">Nech Flow</span>
        </div>

        {sessionProfile ? (
          <div className="space-y-5">
            <div>
              <h1 className="font-display text-2xl font-semibold text-gray-900">Sua sessão</h1>
              <p className="mt-1 text-sm text-gray-500">
                Escolha a empresa que você quer abrir agora.
              </p>
            </div>

            <div className="space-y-2 rounded-2xl border border-gray-200 bg-gray-50 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                  <UserCheck className="h-4 w-4" />
                  Sessão autenticada
                </span>
                <span className="text-xs font-medium text-gray-600">
                  {sessionProfile.globalRole === 'superadmin_nech' ? 'SuperAdmin Nech Flow' : 'Conta Padrão'}
                </span>
              </div>
              <p className="text-sm font-semibold text-gray-900">
                {sessionProfile.fullName || sessionProfile.email}
              </p>
              <p className="text-xs text-gray-600">{sessionProfile.email}</p>
            </div>

            {sessionProfile.globalRole === 'superadmin_nech' && (
              <button
                type="button"
                onClick={onOpenCentralPanel}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
              >
                <Crown className="h-4 w-4 text-highlight" />
                <span>Abrir a Plataforma</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            <div className="space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Empresas autorizadas ({sessionProfile.memberships.length})
              </h2>
              {sessionProfile.memberships.length === 0 ? (
                <p className="rounded-xl border border-gray-200 p-3 text-xs text-gray-500">
                  {sessionProfile.globalRole === 'superadmin_nech'
                    ? 'Use a Plataforma para gerenciar e abrir qualquer empresa cadastrada.'
                    : 'Sua conta ainda não está vinculada a nenhuma empresa ativa.'}
                </p>
              ) : (
                <div className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200">
                  {sessionProfile.memberships.map((m) => {
                    const isSelected = activeCompanyId === m.companyId;
                    return (
                      <div
                        key={m.companyId}
                        className={`flex items-center justify-between gap-3 p-3 ${
                          isSelected ? 'bg-highlight/20' : 'bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-gray-900">{m.companyName}</p>
                          <p className="text-xs text-gray-500">
                            {roleLabel(m.role)} · {m.companyStatus === 'active' ? 'Ativa' : 'Suspensa'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectCompanyWorkspace(m.companyId)}
                          className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                            isSelected
                              ? 'bg-highlight text-highlight-foreground'
                              : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                          }`}
                        >
                          {isSelected ? 'Aberta' : 'Abrir Espaço'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-gray-300 px-4 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
            >
              <LogOut className="h-4 w-4" />
              <span>Encerrar Sessão</span>
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-3xl font-semibold text-gray-900">Bom ter você por aqui.</h1>
              <p className="mt-2 text-sm text-gray-500">
                Entre e acompanhe o próximo capítulo do seu negócio.
              </p>
            </div>

            {!isConfigured && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div className="space-y-1.5 text-xs text-amber-950">
                    <p className="text-sm font-semibold">Conexão com Supabase Auth aguardando configuração externa</p>
                    <p className="leading-relaxed text-amber-900">
                      Para ativar login real de usuários, perfis e gravação multiempresa no banco, configure as
                      variáveis exclusivas de servidor abaixo e execute as migrações SQL da pasta{' '}
                      <code className="rounded bg-amber-100 px-1 font-mono">supabase/migrations</code>:
                    </p>
                    <ul className="list-inside list-disc space-y-0.5 pt-1 font-mono text-[11px] text-amber-900">
                      {(authStatus?.missingEnvVars || ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']).map((v) => (
                        <li key={v}>{v}</li>
                      ))}
                    </ul>
                    <p className="pt-1 text-[11px] text-amber-800">
                      Nenhuma conta fictícia ou simulação de login foi criada. Enquanto o ambiente externo não
                      estiver conectado, o modo Sandbox local continua disponível normalmente.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                  {errorMsg}
                </div>
              )}

              <div>
                <label htmlFor="login-email" className="mb-2 block text-xs font-semibold text-gray-600">
                  E-mail
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={!isConfigured || isSubmitting}
                  placeholder="voce@empresa.com.br"
                  autoComplete="email"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="login-password" className="mb-2 block text-xs font-semibold text-gray-600">
                  Senha
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={!isConfigured || isSubmitting}
                  placeholder="Sua senha"
                  autoComplete="current-password"
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                disabled={!isConfigured || isSubmitting}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500"
              >
                <span>
                  {isSubmitting
                    ? 'Validando acesso...'
                    : isConfigured
                    ? 'Entrar'
                    : 'Login bloqueado (Supabase não configurado)'}
                </span>
                {isConfigured && !isSubmitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <div className="flex items-center justify-between gap-3 border-t border-gray-100 pt-4 text-[11px] text-gray-500">
              <span>Nenhuma chave privada fica no navegador.</span>
              <button
                type="button"
                onClick={onReturnToSandbox}
                className="shrink-0 cursor-pointer text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Voltar ao Sandbox
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Perfis de acesso e isolamento multiempresa (recolhido por padrão) */}
      <details className="group rounded-3xl border border-gray-200 bg-white shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2 text-sm font-semibold text-gray-900">
            <KeyRound className="h-4 w-4 text-indigo-600" />
            Como funcionam os perfis de acesso
          </span>
          <ChevronDown className="h-4 w-4 text-gray-500 transition-transform group-open:rotate-180" />
        </summary>

        <div className="space-y-4 border-t border-gray-100 p-5">
          <p className="text-xs text-gray-500">
            Controle aplicado no servidor e reforçado pelas políticas RLS do PostgreSQL por{' '}
            <code className="font-mono text-gray-700">company_id</code>.
          </p>

          <div className="grid grid-cols-1 gap-3">
            {ROLE_DESCRIPTIONS.map((role) => {
              const Icon = role.icon;
              return (
                <div key={role.id} className="space-y-2 rounded-2xl border border-gray-200 bg-gray-50/50 p-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-indigo-600">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900">{role.title}</h3>
                      <p className="text-[11px] text-gray-500">
                        {role.scope} · <code className="font-mono">{role.id}</code>
                      </p>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-gray-600">{role.description}</p>
                </div>
              );
            })}
          </div>

          <div className="space-y-1.5 rounded-2xl border border-gray-200 bg-slate-50 p-4 text-xs text-slate-700">
            <p className="flex items-center gap-1.5 font-semibold text-slate-900">
              <Building2 className="h-4 w-4 text-slate-700" />
              Separação garantida entre empresas
            </p>
            <p className="leading-relaxed">
              Cada sessão recebe um token verificado pelo servidor. Um membro autenticado da Empresa A jamais
              visualiza ou altera configurações, conversas, clientes ou leads da Empresa B, nem consegue acionar
              rotas administrativas da Plataforma.
            </p>
          </div>
        </div>
      </details>
    </div>
  );
}

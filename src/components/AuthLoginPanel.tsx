import React, { useState } from 'react';
import {
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
  Building2,
  AlertTriangle,
  ArrowRight,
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
  onLoginSuccess: (accessToken: string, profile: AuthSessionProfile) => void;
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
      onLoginSuccess(data.accessToken, data.profile);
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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Authentication card */}
        <div className="lg:col-span-5 bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-5">
          <div className="border-b border-gray-100 pb-4">
            <div className="flex items-center gap-2.5 text-slate-900">
              <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Acesso Seguro Nech Flow
                </h2>
                <p className="text-xs text-gray-500">
                  Autenticação real via Supabase Auth · Sessão mantida apenas em memória
                </p>
              </div>
            </div>
          </div>

          {!isConfigured && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1.5 text-xs text-amber-950">
                  <p className="font-semibold text-sm">
                    Conexão com Supabase Auth aguardando configuração externa
                  </p>
                  <p className="leading-relaxed text-amber-900">
                    Para ativar login real de usuários, perfis e gravação multiempresa no banco,
                    configure as variáveis exclusivas de servidor abaixo e execute as migrações
                    SQL da pasta <code className="font-mono bg-amber-100 px-1 rounded">supabase/migrations</code>:
                  </p>
                  <ul className="list-disc list-inside font-mono text-[11px] text-amber-900 space-y-0.5 pt-1">
                    {(authStatus?.missingEnvVars || ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']).map((v) => (
                      <li key={v}>{v}</li>
                    ))}
                  </ul>
                  <p className="text-[11px] text-amber-800 pt-1">
                    Nenhuma conta fictícia ou simulação de login foi criada. Enquanto o ambiente
                    externo não estiver conectado, o modo Sandbox local continua disponível normalmente.
                  </p>
                </div>
              </div>
            </div>
          )}

          {sessionProfile ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4" />
                    Sessão autenticada
                  </span>
                  <span className="text-xs text-emerald-700 font-medium">
                    {roleLabel(sessionProfile.globalRole === 'superadmin_nech' ? 'superadmin_nech' : 'company_viewer').split(' ')[0] === 'SuperAdmin'
                      ? 'SuperAdmin Nech Flow'
                      : 'Conta Padrão'}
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
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Crown className="w-4 h-4 text-amber-400" />
                  <span>Abrir Painel Central Nech Flow</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Empresas autorizadas ({sessionProfile.memberships.length})
                </h3>
                {sessionProfile.memberships.length === 0 ? (
                  <p className="text-xs text-gray-500 border border-gray-200 rounded-xl p-3">
                    {sessionProfile.globalRole === 'superadmin_nech'
                      ? 'Use o Painel Central Nech Flow para gerenciar e abrir qualquer empresa cadastrada.'
                      : 'Sua conta ainda não está vinculada a nenhuma empresa ativa.'}
                  </p>
                ) : (
                  <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                    {sessionProfile.memberships.map((m) => {
                      const isSelected = activeCompanyId === m.companyId;
                      return (
                        <div
                          key={m.companyId}
                          className={`p-3 flex items-center justify-between gap-3 ${
                            isSelected ? 'bg-indigo-50/70' : 'bg-white'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-gray-900 truncate">
                              {m.companyName}
                            </p>
                            <p className="text-xs text-gray-500">
                              {roleLabel(m.role)} · {m.companyStatus === 'active' ? 'Ativa' : 'Suspensa'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectCompanyWorkspace(m.companyId)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-600 text-white'
                                : 'bg-gray-100 hover:bg-gray-200 text-gray-800'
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
                className="w-full py-2.5 px-4 rounded-xl border border-gray-300 hover:bg-gray-50 text-gray-700 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Encerrar Sessão</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-700 font-medium">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  E-mail corporativo
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={!isConfigured || isSubmitting}
                  placeholder="voce@empresa.com.br"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 disabled:bg-gray-100 disabled:text-gray-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Senha
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={!isConfigured || isSubmitting}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 disabled:bg-gray-100 disabled:text-gray-400"
                />
              </div>

              <button
                type="submit"
                disabled={!isConfigured || isSubmitting}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 disabled:text-gray-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Validando acesso...'
                    : isConfigured
                    ? 'Entrar com Supabase Auth'
                    : 'Login bloqueado (Supabase não configurado)'}
                </span>
              </button>

              <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <span>Nenhuma chave privada fica no navegador.</span>
                <button
                  type="button"
                  onClick={onReturnToSandbox}
                  className="font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  Voltar ao Sandbox
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Right column: RBAC roles & isolation guarantees */}
        <div className="lg:col-span-7 bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-5">
          <div className="border-b border-gray-100 pb-4 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-600" />
                <span>Perfis de Acesso e Isolamento Multiempresa</span>
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Controle aplicado no servidor e reforçado pelas políticas RLS do PostgreSQL por{' '}
                <code className="font-mono text-gray-700">company_id</code>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {ROLE_DESCRIPTIONS.map((role) => {
              const Icon = role.icon;
              return (
                <div
                  key={role.id}
                  className="p-4 rounded-xl border border-gray-200 bg-gray-50/50 space-y-2"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-white border border-gray-200 flex items-center justify-center text-indigo-600 shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900">{role.title}</h4>
                      <p className="text-[11px] text-gray-500">
                        {role.scope} · <code className="font-mono">{role.id}</code>
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed">{role.description}</p>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-gray-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1.5">
            <p className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-slate-700" />
              Separação garantida entre empresas
            </p>
            <p className="leading-relaxed">
              Cada sessão recebe um token verificado pelo servidor. Um membro autenticado da
              Empresa A jamais visualiza ou altera configurações, conversas, clientes ou leads
              da Empresa B, nem consegue acionar rotas administrativas do Painel Central Nech Flow.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

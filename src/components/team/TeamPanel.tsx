import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, ShieldAlert, UsersRound } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { useSession } from '../../app/SessionProvider';
import { TEAM_ROLE_HELP, TEAM_ROLE_LABELS } from '../../lib/teamRoles';
import type { CompanyRole, TeamListResult, TeamMember } from '../../types';
import { fetchTeam, updateTeamMember } from './teamApi';

const ROLE_ORDER: CompanyRole[] = ['company_admin', 'company_agent', 'company_viewer'];

function formatSince(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR');
}

export function TeamPanel() {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace, currentWorkspaceRole } = useSession();
  const canManage = currentWorkspaceRole === 'company_admin' || currentWorkspaceRole === 'superadmin_nech';

  const [team, setTeam] = useState<TeamListResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId || !canManage) {
      setTeam(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setTeam(await fetchTeam(authAccessToken, activeCompanyId));
    } catch (err: any) {
      setError(err?.message || 'Não foi possível carregar a equipe.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticatedWorkspace, authAccessToken, activeCompanyId, canManage]);

  useEffect(() => {
    void load();
  }, [load]);

  const apply = async (member: TeamMember, patch: { role?: CompanyRole; is_active?: boolean }) => {
    if (!authAccessToken || !activeCompanyId) return;
    setBusyId(member.id);
    setError(null);
    try {
      await updateTeamMember(authAccessToken, activeCompanyId, member.id, patch);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar a alteração.');
    } finally {
      setBusyId(null);
    }
  };

  if (!isAuthenticatedWorkspace) {
    return (
      <div className="mx-auto max-w-3xl rounded-3xl border border-gray-200 bg-white p-6 text-sm text-gray-600 shadow-sm">
        Entre com uma empresa para ver a equipe.
      </div>
    );
  }

  if (!canManage) {
    return (
      <div className="mx-auto flex max-w-3xl items-start gap-3 rounded-3xl border border-amber-200 bg-amber-50 p-6 text-sm text-gray-700">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p>Só administradores da empresa podem ver e gerenciar a equipe.</p>
      </div>
    );
  }

  const limitText =
    team && team.maxTeamMembers !== null
      ? `${team.activeCount} de ${team.maxTeamMembers} membros ativos no plano`
      : team
        ? `${team.activeCount} membros ativos`
        : '';

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-gray-500">Quem pode fazer o quê na sua empresa</p>
          <h1 className="font-display text-3xl font-bold text-gray-900">Equipe</h1>
          <p className="mt-1 text-xs text-gray-500">
            Defina o que cada pessoa pode fazer e quem está com acesso ativo.
          </p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
          <UsersRound className="h-5 w-5" />
        </span>
      </header>

      <p className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
        Para incluir uma pessoa nova na empresa, fale com a Nech. Aqui você ajusta o papel e ativa ou desativa o acesso de
        quem já faz parte. Ninguém é excluído: desativar só bloqueia o acesso.
      </p>

      {error && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      {loading && !team ? (
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando equipe…
        </div>
      ) : (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-gray-900">Membros</h2>
              <p className="text-xs text-gray-500">{team ? `${team.members.length} na equipe` : ''}</p>
            </div>
            {limitText && (
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                {limitText}
              </span>
            )}
          </div>
          <ul className="divide-y divide-gray-100">
            {(team?.members || []).map((m) => (
              <li key={m.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={m.full_name || m.email} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">
                      {m.full_name || 'Sem nome cadastrado'}
                      {m.is_self && (
                        <span className="ml-2 rounded-full bg-indigo-50 px-2 py-0.5 text-xs text-indigo-700">você</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-gray-600">{m.email || 'E-mail não disponível'}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          m.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {m.is_active ? 'Acesso ativo' : 'Acesso desativado'}
                      </span>
                      {formatSince(m.created_at) ? `desde ${formatSince(m.created_at)}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor={`role-${m.id}`}>
                    Papel de {m.full_name || m.email || 'membro'}
                  </label>
                  <select
                    id={`role-${m.id}`}
                    value={m.role}
                    disabled={busyId === m.id}
                    onChange={(e) => void apply(m, { role: e.target.value as CompanyRole })}
                    className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none disabled:bg-gray-100"
                    title={TEAM_ROLE_HELP[m.role]}
                  >
                    {ROLE_ORDER.map((r) => (
                      <option key={r} value={r}>
                        {TEAM_ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => void apply(m, { is_active: !m.is_active })}
                    className={`rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${
                      m.is_active
                        ? 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`}
                  >
                    {busyId === m.id ? 'Salvando…' : m.is_active ? 'Desativar' : 'Reativar'}
                  </button>
                </div>
              </li>
            ))}
            {team && team.members.length === 0 && (
              <li className="py-4 text-sm text-gray-600">Nenhum membro encontrado.</li>
            )}
          </ul>
        </div>
      )}

      <dl className="grid gap-3 text-xs text-gray-600 sm:grid-cols-3">
        {ROLE_ORDER.map((r) => (
          <div key={r} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <dt className="font-display text-sm font-bold text-gray-900">{TEAM_ROLE_LABELS[r]}</dt>
            <dd className="mt-1">{TEAM_ROLE_HELP[r]}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

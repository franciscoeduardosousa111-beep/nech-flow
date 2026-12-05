import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, ShieldAlert } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/custom/Badge';
import { Button } from '../ui/custom/Button';
import { Card } from '../ui/custom/Card';
import { EmptyState } from '../ui/custom/EmptyState';
import { SectionHeading } from '../ui/custom/PageHeading';
import { Select } from '../ui/custom/Select';
import { useSession } from '../../app/SessionProvider';
import { TEAM_ROLE_HELP, TEAM_ROLE_LABELS } from '../../lib/teamRoles';
import type { CompanyRole, TeamListResult, TeamMember } from '../../types';
import { fetchTeam, updateTeamMember } from './teamApi';

const ROLE_ORDER: CompanyRole[] = ['company_admin', 'company_agent', 'company_viewer'];
const ROLE_OPTIONS = ROLE_ORDER.map((r) => ({ value: r, label: TEAM_ROLE_LABELS[r] }));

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
      <Card className="mx-auto max-w-3xl !p-6 text-sm text-gray-600">Entre com uma empresa para ver a equipe.</Card>
    );
  }

  if (!canManage) {
    return (
      <div className="mx-auto flex max-w-3xl items-start gap-3 rounded-[24px] border border-amber-200 bg-amber-50 p-6 text-sm text-gray-700">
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
    <div className="space-y-5">
      <SectionHeading title="Equipe" subtitle="Defina o que cada pessoa pode fazer e quem está com acesso ativo." />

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
        <Card className="!p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-gray-900">Membros</h3>
              <p className="text-xs text-gray-500">{team ? `${team.members.length} na equipe` : ''}</p>
            </div>
            {limitText && <Badge tone="brand">{limitText}</Badge>}
          </div>
          <ul className="divide-y divide-gray-100">
            {(team?.members || []).map((m) => (
              <li key={m.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={m.full_name || m.email} />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 truncate text-sm font-semibold text-gray-900">
                      <span className="truncate">{m.full_name || 'Sem nome cadastrado'}</span>
                      {m.is_self && <Badge tone="brand">você</Badge>}
                    </p>
                    <p className="truncate text-xs text-gray-600">{m.email || 'E-mail não disponível'}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
                      <Badge tone={m.is_active ? 'success' : 'muted'}>
                        {m.is_active ? 'Acesso ativo' : 'Acesso desativado'}
                      </Badge>
                      {formatSince(m.created_at) ? `desde ${formatSince(m.created_at)}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-48">
                    <Select
                      id={`role-${m.id}`}
                      aria-label={`Papel de ${m.full_name || m.email || 'membro'}`}
                      options={ROLE_OPTIONS}
                      value={m.role}
                      disabled={busyId === m.id}
                      className="!appearance-auto !pr-3"
                      title={TEAM_ROLE_HELP[m.role]}
                      onChange={(e) => void apply(m, { role: e.target.value as CompanyRole })}
                    />
                  </div>
                  <Button
                    variant={m.is_active ? 'default' : 'primary'}
                    disabled={busyId === m.id}
                    onClick={() => void apply(m, { is_active: !m.is_active })}
                  >
                    {busyId === m.id ? 'Salvando…' : m.is_active ? 'Desativar' : 'Reativar'}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {team && team.members.length === 0 && (
            <EmptyState icon="users" title="Nenhum membro encontrado." className="!py-8" />
          )}
        </Card>
      )}

      <dl className="grid gap-3 text-xs text-gray-600 sm:grid-cols-3">
        {ROLE_ORDER.map((r) => (
          <div key={r}>
            <Card className="!p-4">
              <dt className="font-display text-sm font-semibold text-gray-900">{TEAM_ROLE_LABELS[r]}</dt>
              <dd className="mt-1">{TEAM_ROLE_HELP[r]}</dd>
            </Card>
          </div>
        ))}
      </dl>
    </div>
  );
}

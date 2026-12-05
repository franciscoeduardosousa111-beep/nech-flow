import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, ShieldAlert } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import type { FinancialAccount } from '../../types';
import { Badge } from '../ui/custom/Badge';
import { Button } from '../ui/custom/Button';
import { Card } from '../ui/custom/Card';
import { EmptyState } from '../ui/custom/EmptyState';
import { Input } from '../ui/custom/Input';
import { SectionHeading } from '../ui/custom/PageHeading';
import {
  createFinancialAccountRequest,
  fetchFinancialAccounts,
  setFinancialAccountActiveRequest,
} from './accountsApi';

const NAME_MAX = 60;

function formatSince(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR');
}

export function AccountsPanel() {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace, currentWorkspaceRole } = useSession();
  const canManage = currentWorkspaceRole === 'company_admin' || currentWorkspaceRole === 'superadmin_nech';

  const [accounts, setAccounts] = useState<FinancialAccount[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId || !canManage) {
      setAccounts(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchFinancialAccounts(authAccessToken, activeCompanyId);
      setAccounts(data.items);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível carregar as contas.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticatedWorkspace, authAccessToken, activeCompanyId, canManage]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authAccessToken || !activeCompanyId) return;
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean) {
      setError('Informe o nome da conta.');
      return;
    }
    setCreating(true);
    setError(null);
    try {
      await createFinancialAccountRequest(authAccessToken, activeCompanyId, { name: clean });
      setName('');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível cadastrar a conta.');
    } finally {
      setCreating(false);
    }
  };

  const toggle = async (account: FinancialAccount) => {
    if (!authAccessToken || !activeCompanyId) return;
    setBusyId(account.id);
    setError(null);
    try {
      await setFinancialAccountActiveRequest(authAccessToken, activeCompanyId, account.id, {
        is_active: !account.is_active,
      });
      await load();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar a alteração.');
    } finally {
      setBusyId(null);
    }
  };

  if (!isAuthenticatedWorkspace) {
    return (
      <Card className="mx-auto max-w-3xl !p-6 text-sm text-gray-600">Entre com uma empresa para ver as contas.</Card>
    );
  }

  if (!canManage) {
    return (
      <div className="mx-auto flex max-w-3xl items-start gap-3 rounded-[24px] border border-amber-200 bg-amber-50 p-6 text-sm text-gray-700">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p>Só administradores da empresa podem ver e gerenciar as contas.</p>
      </div>
    );
  }

  const activeCount = (accounts || []).filter((a) => a.is_active).length;

  return (
    <div className="space-y-5">
      <SectionHeading title="Contas" subtitle="As contas que aparecem ao abrir um caixa no Financeiro." />

      <p className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
        O nome de uma conta não pode ser alterado, para o histórico dos caixas continuar igual. Se precisar de outro
        nome, desative a conta e cadastre uma nova. Ninguém é excluído: desativar só tira a conta da lista de novos
        caixas, e os caixas antigos continuam como estão.
      </p>

      {error && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      <Card className="!p-6">
        <form onSubmit={create} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Input
            label="Nova conta"
            value={name}
            maxLength={NAME_MAX}
            disabled={creating}
            placeholder="Ex.: Caixa da recepção"
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit" variant="primary" isLoading={creating} className="shrink-0">
            {!creating && <Plus className="h-4 w-4" />} Cadastrar
          </Button>
        </form>
      </Card>

      {loading && !accounts ? (
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando contas…
        </div>
      ) : (
        <Card className="!p-6">
          <div className="mb-4">
            <h3 className="font-display text-lg font-semibold text-gray-900">Contas cadastradas</h3>
            <p className="text-xs text-gray-500">{accounts ? `${accounts.length} no total, ${activeCount} ativas` : ''}</p>
          </div>
          <ul className="divide-y divide-gray-100">
            {(accounts || []).map((a) => (
              <li key={a.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900">{a.name}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
                    <Badge tone={a.is_active ? 'success' : 'muted'}>{a.is_active ? 'Ativa' : 'Desativada'}</Badge>
                    {formatSince(a.created_at) ? `desde ${formatSince(a.created_at)}` : ''}
                  </p>
                </div>
                <Button
                  variant={a.is_active ? 'default' : 'primary'}
                  disabled={busyId === a.id}
                  onClick={() => void toggle(a)}
                >
                  {busyId === a.id ? 'Salvando…' : a.is_active ? 'Desativar' : 'Reativar'}
                </Button>
              </li>
            ))}
          </ul>
          {accounts && accounts.length === 0 && (
            <EmptyState
              icon="inbox"
              title="Nenhuma conta cadastrada ainda."
              description="Cadastre a primeira acima para poder abrir um caixa."
              className="!py-8"
            />
          )}
        </Card>
      )}
    </div>
  );
}

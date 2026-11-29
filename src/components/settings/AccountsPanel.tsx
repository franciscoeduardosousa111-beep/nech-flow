import React, { useCallback, useEffect, useState } from 'react';
import { Landmark, Loader2, Plus, ShieldAlert } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import type { FinancialAccount } from '../../types';
import {
  createFinancialAccountRequest,
  fetchFinancialAccounts,
  setFinancialAccountActiveRequest,
} from './accountsApi';

const NAME_MAX = 60;

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-gray-100';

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
      <div className="mx-auto max-w-3xl rounded-3xl border border-gray-200 bg-white p-6 text-sm text-gray-600 shadow-sm">
        Entre com uma empresa para ver as contas.
      </div>
    );
  }

  if (!canManage) {
    return (
      <div className="mx-auto flex max-w-3xl items-start gap-3 rounded-3xl border border-amber-200 bg-amber-50 p-6 text-sm text-gray-700">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p>Só administradores da empresa podem ver e gerenciar as contas.</p>
      </div>
    );
  }

  const activeCount = (accounts || []).filter((a) => a.is_active).length;

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-gray-900">Contas</h2>
          <p className="text-xs text-gray-500">As contas que aparecem ao abrir um caixa no Financeiro.</p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
          <Landmark className="h-5 w-5" />
        </span>
      </header>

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

      <form onSubmit={create} className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
        <label className="block space-y-1.5 text-xs font-semibold text-gray-700">
          Nova conta
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              className={inputClass}
              value={name}
              maxLength={NAME_MAX}
              disabled={creating}
              placeholder="Ex.: Caixa da recepção"
              onChange={(e) => setName(e.target.value)}
            />
            <button
              type="submit"
              disabled={creating}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Cadastrar
            </button>
          </div>
        </label>
      </form>

      {loading && !accounts ? (
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando contas…
        </div>
      ) : (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-4">
            <h2 className="font-display text-lg font-bold text-gray-900">Contas cadastradas</h2>
            <p className="text-xs text-gray-500">
              {accounts ? `${accounts.length} no total, ${activeCount} ativas` : ''}
            </p>
          </div>
          <ul className="divide-y divide-gray-100">
            {(accounts || []).map((a) => (
              <li key={a.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900">{a.name}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        a.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {a.is_active ? 'Ativa' : 'Desativada'}
                    </span>
                    {formatSince(a.created_at) ? `desde ${formatSince(a.created_at)}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === a.id}
                  onClick={() => void toggle(a)}
                  className={`rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${
                    a.is_active
                      ? 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  }`}
                >
                  {busyId === a.id ? 'Salvando…' : a.is_active ? 'Desativar' : 'Reativar'}
                </button>
              </li>
            ))}
            {accounts && accounts.length === 0 && (
              <li className="py-4 text-sm text-gray-600">
                Nenhuma conta cadastrada ainda. Cadastre a primeira acima para poder abrir um caixa.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

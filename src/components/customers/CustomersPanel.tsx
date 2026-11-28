import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { Loader2, Plus, Search, Users } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import { formatBirthDate, formatPhone } from '../../lib/customerFormat';
import type { CustomerListResult, CustomerStatus } from '../../types';
import { CustomerForm } from './CustomerForm';
import { HealthDataNotice } from './HealthDataNotice';
import { createCustomerRequest, fetchCustomers } from './customersApi';

const inputClass =
  'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500';

export function CustomersPanel() {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace, currentWorkspaceRole } = useSession();
  const { key: verticalKey, data: vertical } = useVertical();
  const navigate = useNavigate();

  const canWrite =
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech';
  const title = vertical.rotulos.clientes;

  const [searchInput, setSearchInput] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<CustomerStatus | 'all'>('active');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<CustomerListResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Espera o usuário parar de digitar antes de buscar.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId) {
      setResult(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchCustomers(authAccessToken, activeCompanyId, { q, status, page })
      .then((data) => {
        if (!cancelled) setResult(data);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setResult(null);
          setError(err?.message || 'Falha ao carregar a lista.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticatedWorkspace, authAccessToken, activeCompanyId, q, status, page]);

  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;

  if (!isAuthenticatedWorkspace) {
    return (
      <section className="space-y-4">
        <Header title={title} />
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Você está no modo demonstração. Entre com uma conta e abra uma empresa para ver e cadastrar{' '}
          {title.toLowerCase()} reais.
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <Header title={title} />
      <HealthDataNotice vertical={verticalKey} />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <input
            className={`${inputClass} w-full pl-9`}
            placeholder="Buscar por nome, telefone ou e-mail"
            value={searchInput}
            maxLength={80}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <select
          className={inputClass}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as CustomerStatus | 'all');
            setPage(1);
          }}
          aria-label="Filtrar por situação"
        >
          <option value="active">Ativos</option>
          <option value="archived">Arquivados</option>
          <option value="all">Todos</option>
        </select>
        {canWrite && (
          <button
            type="button"
            onClick={() => {
              setCreating((v) => !v);
              setCreateError(null);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> Novo cadastro
          </button>
        )}
      </div>

      {creating && canWrite && (
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-gray-900">Novo cadastro</h3>
          {createError && (
            <div role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {createError}
            </div>
          )}
          <CustomerForm
            initial={null}
            disabled={false}
            saving={saving}
            submitLabel="Cadastrar"
            onCancel={() => setCreating(false)}
            onValidationError={setCreateError}
            onSubmit={async (payload) => {
              if (!authAccessToken || !activeCompanyId) return;
              setSaving(true);
              setCreateError(null);
              try {
                const created = await createCustomerRequest(authAccessToken, activeCompanyId, payload);
                navigate({ to: `/clientes/${created.id}` as never });
              } catch (err: any) {
                setCreateError(err?.message || 'Não foi possível cadastrar.');
              } finally {
                setSaving(false);
              }
            }}
          />
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
        </div>
      )}

      {result && (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          {result.items.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-gray-500">
              {q || status !== 'active'
                ? 'Nenhum cadastro encontrado com esse filtro.'
                : `Nenhum cadastro ainda. ${canWrite ? 'Use "Novo cadastro" para começar.' : ''}`}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-100 bg-gray-50 text-xs font-semibold text-gray-600">
                  <tr>
                    <th className="px-4 py-2">Nome</th>
                    <th className="px-4 py-2">Telefone</th>
                    <th className="px-4 py-2">E-mail</th>
                    <th className="px-4 py-2">Nascimento</th>
                    <th className="px-4 py-2">Etiquetas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {result.items.map((c) => (
                    <tr key={c.id} className="hover:bg-gray-50">
                      <td className="px-4 py-2 font-medium text-gray-900">
                        <Link to={`/clientes/${c.id}` as never} className="hover:text-indigo-600 hover:underline">
                          {c.name}
                        </Link>
                        {c.status === 'archived' && (
                          <span className="ml-2 rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                            {c.anonymized ? 'anonimizado' : 'arquivado'}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-gray-700">{formatPhone(c.phone) || '—'}</td>
                      <td className="px-4 py-2 text-gray-700">{c.email || '—'}</td>
                      <td className="whitespace-nowrap px-4 py-2 text-gray-700">{formatBirthDate(c.birth_date) || '—'}</td>
                      <td className="px-4 py-2">
                        <div className="flex flex-wrap gap-1">
                          {c.tags.map((t) => (
                            <span key={t} className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                              {t}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {result.total > 0 && (
            <div className="flex items-center justify-between border-t border-gray-100 px-4 py-2 text-xs text-gray-600">
              <span>
                {result.total} {result.total === 1 ? 'cadastro' : 'cadastros'} · página {result.page} de {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-semibold hover:bg-gray-50 disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-semibold hover:bg-gray-50 disabled:opacity-40"
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function Header({ title }: { title: string }) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <h2 className="font-display text-lg font-bold text-gray-900">{title}</h2>
        <p className="text-xs text-gray-500">Cadastro e ficha de contato</p>
      </div>
      <Users className="h-6 w-6 text-gray-400" />
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowUpRight, Loader2, Plus, Search, Users, Shield } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import { Avatar } from '../ui/Avatar';
import { formatBirthDate, formatPhone } from '../../lib/customerFormat';
import type { CustomerListResult, CustomerStatus } from '../../types';
import { CustomerForm } from './CustomerForm';
import { HealthDataNotice } from './HealthDataNotice';
import { createCustomerRequest, fetchCustomers } from './customersApi';
import { buildSectorSample } from '../../demo/sampleData';

const inputClass =
  'rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500';

export function CustomersPanel() {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace, currentWorkspaceRole, isDemoDiagnostico } = useSession();
  const { key: verticalKey, data: vertical } = useVertical();
  const navigate = useNavigate();

  const canWrite =
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech';
  const title = vertical.rotulos.clientes;

  // Demo data
  const demoData = isDemoDiagnostico ? buildSectorSample(verticalKey) : null;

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

  // Modo demo pós-diagnóstico: mostra dados de exemplo
  if (isDemoDiagnostico) {
    return (
      <section className="space-y-5">
        <Header
          title={title}
          action={
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm font-semibold text-gray-500 cursor-not-allowed"
              title="Disponível na conta real"
            >
              <Plus className="h-4 w-4" /> Novo cadastro
            </button>
          }
        />
        <HealthDataNotice vertical={verticalKey} />
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex items-center gap-2">
          <Shield className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
          <span>Exemplo fictício — nada é salvo</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
            <input
              className={`${inputClass} w-full pl-9`}
              placeholder="Buscar por nome, telefone ou e-mail"
              value={searchInput}
              maxLength={80}
              onChange={(e) => setSearchInput(e.target.value)}
              disabled
              title="Disponível na conta real"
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
            disabled
            title="Disponível na conta real"
          >
            <option value="active">Ativos</option>
            <option value="archived">Arquivados</option>
            <option value="all">Todos</option>
          </select>
        </div>

        <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
          {demoData?.clientes.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-5 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <Users className="h-6 w-6" />
              </span>
              <p className="text-sm font-semibold text-gray-800">Nenhum cadastro de exemplo</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-100 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Nome</th>
                    <th className="px-4 py-3">Resumo</th>
                    <th className="px-4 py-3">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {demoData?.clientes.map((c) => {
                    const situacaoClass =
                      c.situacao === 'Ativo'
                        ? 'bg-emerald-50 text-emerald-700'
                        : c.situacao === 'Novo'
                          ? 'bg-indigo-50 text-indigo-700'
                          : c.situacao === 'Em acompanhamento'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-gray-50 text-gray-700';
                    return (
                      <tr key={c.nome} className="hover:bg-indigo-50/40">
                        <td className="px-4 py-3.5 font-medium text-gray-900">
                          <div className="flex items-center gap-3">
                            <Avatar name={c.nome} />
                            <span>{c.nome}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-gray-700">{c.resumo}</td>
                        <td className="px-4 py-3.5">
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${situacaoClass}`}>
                            {c.situacao}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    );
  }

  if (!isAuthenticatedWorkspace) {
    return (
      <section className="space-y-5">
        <Header title={title} />
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Você está no modo demonstração. Entre com uma conta e abra uma empresa para ver e cadastrar{' '}
          {title.toLowerCase()} reais.
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-5">
      <Header
        title={title}
        action={
          canWrite ? (
            <button
              type="button"
              onClick={() => {
                setCreating((v) => !v);
                setCreateError(null);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" /> Novo cadastro
            </button>
          ) : null
        }
      />
      <HealthDataNotice vertical={verticalKey} />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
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
        {result && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-600">
            <Users className="h-3.5 w-3.5" /> {result.total} {result.total === 1 ? 'cadastro' : 'cadastros'}
          </span>
        )}
      </div>

      {creating && canWrite && (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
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
        <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
          {result.items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-5 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <Users className="h-6 w-6" />
              </span>
              <p className="text-sm font-semibold text-gray-800">
                {q || status !== 'active' ? 'Nenhum cadastro encontrado' : 'Nenhum cadastro ainda'}
              </p>
              <p className="max-w-sm text-xs text-gray-500">
                {q || status !== 'active'
                  ? 'Nenhum cadastro corresponde a esse filtro.'
                  : canWrite
                    ? 'Use "Novo cadastro" para começar.'
                    : 'Quando houver cadastros, eles aparecem aqui.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-100 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Nome</th>
                    <th className="px-4 py-3">Telefone</th>
                    <th className="px-4 py-3">E-mail</th>
                    <th className="px-4 py-3">Nascimento</th>
                    <th className="px-4 py-3">Etiquetas</th>
                    <th className="px-4 py-3"><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {result.items.map((c) => (
                    <tr key={c.id} className="hover:bg-indigo-50/40">
                      <td className="px-4 py-3.5 font-medium text-gray-900">
                        <div className="flex items-center gap-3">
                          <Avatar name={c.name} />
                          <Link to={`/clientes/${c.id}` as never} className="font-semibold hover:text-indigo-600 hover:underline">
                            {c.name}
                          </Link>
                          {c.status === 'archived' && (
                            <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                              {c.anonymized ? 'anonimizado' : 'arquivado'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-gray-700">{formatPhone(c.phone) || '—'}</td>
                      <td className="px-4 py-3.5 text-gray-700">{c.email || '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-gray-700">{formatBirthDate(c.birth_date) || '—'}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {c.tags.map((t) => (
                            <span key={t} className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                              {t}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          to={`/clientes/${c.id}` as never}
                          aria-label={`Abrir ficha de ${c.name}`}
                          title="Abrir ficha"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-gray-500 hover:bg-indigo-100 hover:text-indigo-700"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {result.total > 0 && (
            <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3 text-xs text-gray-600">
              <span>
                {result.total} {result.total === 1 ? 'cadastro' : 'cadastros'} · página {result.page} de {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 font-semibold hover:bg-gray-50 disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 font-semibold hover:bg-gray-50 disabled:opacity-40"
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

function Header({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-medium text-gray-500">Cada relacionamento começa com um bom cadastro</p>
        <h2 className="font-display text-3xl font-bold text-gray-900">{title}</h2>
      </div>
      {action}
    </div>
  );
}

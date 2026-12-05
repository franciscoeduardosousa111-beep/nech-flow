import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowUpRight, Loader2, Plus, Users, Shield } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/custom/Badge';
import { Button } from '../ui/custom/Button';
import { Card } from '../ui/custom/Card';
import { EmptyState } from '../ui/custom/EmptyState';
import { PageHeading } from '../ui/custom/PageHeading';
import { SearchInput } from '../ui/custom/SearchInput';
import { Table } from '../ui/custom/Table';
import { formatBirthDate, formatPhone } from '../../lib/customerFormat';
import type { CustomerListResult, CustomerStatus } from '../../types';
import { CustomerForm } from './CustomerForm';
import { HealthDataNotice } from './HealthDataNotice';
import { createCustomerRequest, fetchCustomers } from './customersApi';
import { buildSectorSample } from '../../demo/sampleData';

const selectClass =
  'min-h-[40px] rounded-[12px] border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50';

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
            <Button variant="primary" disabled title="Disponível na conta real">
              <Plus className="h-4 w-4" /> Novo cadastro
            </Button>
          }
        />
        <HealthDataNotice vertical={verticalKey} />
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex items-center gap-2">
          <Shield className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
          <span>Exemplo fictício — nada é salvo</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-[220px] flex-1">
            <SearchInput
              className="!max-w-none block"
              placeholder="Buscar por nome, telefone ou e-mail"
              value={searchInput}
              maxLength={80}
              onChange={setSearchInput}
              disabled
              title="Disponível na conta real"
            />
          </div>
          <select
            className={selectClass}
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

        {!demoData || demoData.clientes.length === 0 ? (
          <Card>
            <EmptyState icon="users" title="Nenhum cadastro de exemplo" />
          </Card>
        ) : (
          <Table
            className="bg-white shadow-sm"
            data={demoData.clientes}
            keyExtractor={(c) => c.nome}
            columns={[
              {
                key: 'nome',
                header: 'Nome',
                render: (c) => (
                  <div className="flex items-center gap-3 font-medium">
                    <Avatar name={c.nome} />
                    <span>{c.nome}</span>
                  </div>
                ),
              },
              { key: 'resumo', header: 'Resumo', render: (c) => c.resumo },
              {
                key: 'situacao',
                header: 'Situação',
                render: (c) => <Badge tone={tomDaSituacao(c.situacao)}>{c.situacao}</Badge>,
              },
            ]}
          />
        )}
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
            <Button
              variant="primary"
              onClick={() => {
                setCreating((v) => !v);
                setCreateError(null);
              }}
            >
              <Plus className="h-4 w-4" /> Novo cadastro
            </Button>
          ) : null
        }
      />
      <HealthDataNotice vertical={verticalKey} />

      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[220px] flex-1">
          <SearchInput
            className="!max-w-none block"
            placeholder="Buscar por nome, telefone ou e-mail"
            value={searchInput}
            maxLength={80}
            onChange={setSearchInput}
          />
        </div>
        <select
          className={selectClass}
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
          <Badge tone="muted" className="gap-1.5 py-1.5">
            <Users className="h-3.5 w-3.5" /> {result.total} {result.total === 1 ? 'cadastro' : 'cadastros'}
          </Badge>
        )}
      </div>

      {creating && canWrite && (
        <Card>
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
        </Card>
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
        <div className="space-y-3">
          {result.items.length === 0 ? (
            <Card>
              <EmptyState
                icon="users"
                title={q || status !== 'active' ? 'Nenhum cadastro encontrado' : 'Nenhum cadastro ainda'}
                description={
                  q || status !== 'active'
                    ? 'Nenhum cadastro corresponde a esse filtro.'
                    : canWrite
                      ? 'Use "Novo cadastro" para começar.'
                      : 'Quando houver cadastros, eles aparecem aqui.'
                }
              />
            </Card>
          ) : (
            <Table<CustomerListResult['items'][number]>
              className="bg-white shadow-sm"
              data={result.items}
              keyExtractor={(c) => c.id}
              columns={[
                {
                  key: 'name',
                  header: 'Nome',
                  render: (c) => (
                    <div className="flex items-center gap-3">
                      <Avatar name={c.name} />
                      <Link to={`/clientes/${c.id}` as never} className="font-semibold hover:text-indigo-600 hover:underline">
                        {c.name}
                      </Link>
                      {c.status === 'archived' && (
                        <Badge tone="muted">{c.anonymized ? 'anonimizado' : 'arquivado'}</Badge>
                      )}
                    </div>
                  ),
                },
                { key: 'phone', header: 'Telefone', className: 'whitespace-nowrap', render: (c) => formatPhone(c.phone) || '—' },
                { key: 'email', header: 'E-mail', render: (c) => c.email || '—' },
                { key: 'birth_date', header: 'Nascimento', className: 'whitespace-nowrap', render: (c) => formatBirthDate(c.birth_date) || '—' },
                {
                  key: 'tags',
                  header: 'Etiquetas',
                  render: (c) => (
                    <div className="flex flex-wrap gap-1">
                      {c.tags.map((t) => (
                        <span key={t}>
                          <Badge tone="brand">{t}</Badge>
                        </span>
                      ))}
                    </div>
                  ),
                },
                {
                  key: 'acoes',
                  header: 'Ações',
                  className: 'text-right',
                  render: (c) => (
                    <Link
                      to={`/clientes/${c.id}` as never}
                      aria-label={`Abrir ficha de ${c.name}`}
                      title="Abrir ficha"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-gray-500 hover:bg-indigo-100 hover:text-indigo-700"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  ),
                },
              ]}
            />
          )}

          {result.total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
              <span>
                {result.total} {result.total === 1 ? 'cadastro' : 'cadastros'} · página {result.page} de {totalPages}
              </span>
              <div className="flex gap-2">
                <Button size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Anterior
                </Button>
                <Button size="sm" disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)}>
                  Próxima
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function tomDaSituacao(situacao: string) {
  if (situacao === 'Ativo') return 'success' as const;
  if (situacao === 'Novo') return 'brand' as const;
  if (situacao === 'Em acompanhamento') return 'warning' as const;
  return 'muted' as const;
}

function Header({ title, action }: { title: string; action?: React.ReactNode }) {
  return <PageHeading title={title} subtitle="Cada relacionamento começa com um bom cadastro" actions={action} />;
}

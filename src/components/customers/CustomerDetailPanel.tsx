import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArchiveRestore, ArchiveX, ArrowLeft, CalendarDays, Check, Loader2, Shield } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import { temModulo } from '../../config/verticals';
import { textosVertical } from '../../lib/verticalText';
import { Avatar } from '../ui/Avatar';
import type { Customer } from '../../types';
import { CustomerAppointmentsTab, formatAppointmentWhen, useCustomerAppointments } from './CustomerAppointments';
import { CustomerDebitsTab } from './CustomerDebits';
import { CustomerForm } from './CustomerForm';
import { CustomerPriceTable } from './CustomerPriceTable';
import { HealthDataNotice } from './HealthDataNotice';
import { fetchCustomer, updateCustomerRequest, type CustomerWritePayload } from './customersApi';
import { CustomerQuotes } from './CustomerQuotes';
import { CustomerQuestionnaires } from './CustomerQuestionnaires';
import { CustomerDocuments } from './CustomerDocuments';
import { CustomerPhotos } from './CustomerPhotos';

type TabKey =
  | 'sobre'
  | 'dados'
  | 'agendamentos'
  | 'debitos'
  | 'orcamentos'
  | 'servicos'
  | 'questionario'
  | 'imagens'
  | 'documentos';

export function CustomerDetailPanel({ customerId }: { customerId: string }) {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace, currentWorkspaceRole, isDemoDiagnostico } = useSession();
  const navigate = useNavigate();
  const { key: verticalKey, data: vertical } = useVertical();
  const txt = textosVertical(vertical);

  const canWrite =
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech';

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [tab, setTab] = useState<TabKey>('sobre');
  const appointments = useCustomerAppointments(customerId);

  useEffect(() => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId) {
      setCustomer(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSaved(false);
    fetchCustomer(authAccessToken, activeCompanyId, customerId)
      .then((data) => {
        if (!cancelled) setCustomer(data);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setCustomer(null);
          setError(err?.message || 'Falha ao carregar o cadastro.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticatedWorkspace, authAccessToken, activeCompanyId, customerId]);

  const save = async (payload: CustomerWritePayload) => {
    if (!authAccessToken || !activeCompanyId || !customer) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const next = await updateCustomerRequest(authAccessToken, activeCompanyId, customer.id, payload);
      setCustomer(next);
      setSaved(true);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar as alterações.');
    } finally {
      setSaving(false);
    }
  };

  const backLink = (
    <Link to={'/clientes' as never} className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline">
      <ArrowLeft className="h-3.5 w-3.5" /> Voltar para {vertical.rotulos.clientes.toLowerCase()}
    </Link>
  );

  const demoBackButton = (
    <button
      type="button"
      onClick={() => navigate({ to: '/clientes' as never })}
      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
    >
      <ArrowLeft className="h-3.5 w-3.5" /> Voltar à lista
    </button>
  );

  // Modo demo pós-diagnóstico: mostra aviso e botão voltar
  if (isDemoDiagnostico) {
    return (
      <section className="space-y-5">
        {demoBackButton}
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex items-center gap-2">
          <Shield className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
          <span>Exemplo fictício — nada é salvo</span>
        </div>
        <p className="text-sm text-gray-700">O detalhe do cadastro está disponível na conta real.</p>
      </section>
    );
  }

  if (!isAuthenticatedWorkspace) {
    return (
      <section className="space-y-5">
        {backLink}
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Você está no modo demonstração. Entre com uma conta e abra uma empresa para ver cadastros reais.
        </div>
      </section>
    );
  }

  const readOnly = !canWrite || Boolean(customer?.anonymized);

  const canSeeDebits =
    (currentWorkspaceRole === 'company_admin' ||
      currentWorkspaceRole === 'company_agent' ||
      currentWorkspaceRole === 'superadmin_nech') &&
    vertical.abasFicha.includes('debitos') &&
    temModulo(vertical, 'financeiro');

  const canSeeServices =
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech';

  const canSeeQuotes =
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech';

  const canSeeQuestionnaires =
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech';

  const canSeeDocuments =
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech';

  const canSeePriceTable =
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech';

  // Build visible tabs based on vertical's abasFicha configuration and role permissions
  const visibleTabsList: [TabKey, string][] = [];
  vertical.abasFicha.forEach((aba: any) => {
    if (aba === 'sobre') {
      visibleTabsList.push(['sobre', vertical.nomesAbas['sobre'] || 'Sobre']);
    } else if (aba === 'dados') {
      visibleTabsList.push(['dados', vertical.nomesAbas['dados'] || 'Dados']);
    } else {
      // Filter based on role and module permissions
      let show = true;
      switch (aba) {
        case 'debitos':
          show = canSeeDebits;
          break;
        case 'servicos':
          show = canSeeServices;
          break;
        case 'questionario':
          show = canSeeQuestionnaires;
          break;
        case 'imagens':
          show = canSeeDocuments;
          break;
        case 'orcamentos':
          show = canSeeQuotes;
          break;
        case 'documentos':
          show = canSeeDocuments;
          break;
        default:
          show = true;
      }
      if (show) {
        visibleTabsList.push([aba as TabKey, vertical.nomesAbas[aba] || aba]);
      }
    }
  });

  // Ensure 'sobre' and 'dados' are always first
  const aboutIndex = visibleTabsList.findIndex(([key]) => key === 'sobre');
  const dadosIndex = visibleTabsList.findIndex(([key]) => key === 'dados');
  const sortedTabs: [TabKey, string][] = [['sobre', 'Sobre'], ['dados', 'Dados']];
  visibleTabsList.forEach(([key]) => {
    if (key !== 'sobre' && key !== 'dados') {
      sortedTabs.push([key, vertical.nomesAbas[key] || key]);
    }
  });

  return (
    <section className="space-y-5">
      {backLink}
      <HealthDataNotice vertical={verticalKey} />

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

      {customer && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar name={customer.name} size="lg" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-gray-500">Ficha de {customer.name}</p>
                <h2 className="font-display text-3xl font-bold text-gray-900">{customer.name}</h2>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600">
                    {customer.status === 'archived' ? (customer.anonymized ? 'Anonimizado' : 'Arquivado') : 'Ativo'}
                  </span>
                  {customer.tags.map((t) => (
                    <span key={t} className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canWrite && !customer.anonymized && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void save({ status: customer.status === 'active' ? 'archived' : 'active' })}
                  className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  {customer.status === 'active' ? (
                    <>
                      <ArchiveX className="h-4 w-4" /> Arquivar
                    </>
                  ) : (
                    <>
                      <ArchiveRestore className="h-4 w-4" /> Reativar
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-sm">
            <CalendarDays className="h-4 w-4 text-indigo-600" />
            <span className="text-gray-600">{txt.proximo}</span>
            <strong className="text-gray-900">
              {appointments.loading
                ? 'Carregando…'
                : appointments.data?.next
                  ? formatAppointmentWhen(appointments.data.next.starts_at, appointments.data.tz)
                  : appointments.error
                    ? 'Não foi possível consultar'
                    : 'Não agendado'}
            </strong>
          </div>

          {customer.anonymized && (
            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-700">
              Este cadastro foi anonimizado por pedido LGPD e não pode mais ser alterado.
            </div>
          )}
          {!canWrite && !customer.anonymized && (
            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-700">
              Seu perfil só permite consultar. Peça a um administrador ou atendente para alterar.
            </div>
          )}

          <div role="tablist" aria-label="Seções da ficha" className="flex gap-1 border-b border-gray-200">
            {sortedTabs.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${
                  tab === key
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'sobre' && (
            <>
            <div className="space-y-4 rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
              {saved && (
                <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-xs font-medium text-green-700">
                  <Check className="h-4 w-4" /> Alterações salvas.
                </div>
              )}
              <CustomerForm
                initial={customer}
                disabled={readOnly}
                saving={saving}
                submitLabel="Salvar alterações"
                onValidationError={(message) => {
                  setSaved(false);
                  setError(message);
                }}
                onSubmit={save}
              />
            </div>
            {canSeePriceTable && <CustomerPriceTable customerId={customer.id} disabled={readOnly} />}
            {canSeeQuotes && activeCompanyId && authAccessToken && (
              <CustomerQuotes
                authToken={authAccessToken}
                companyId={activeCompanyId}
                customerId={customer.id}
                readOnly={readOnly}
              />
            )}
            {canSeeQuestionnaires && activeCompanyId && authAccessToken && (
              <CustomerQuestionnaires
                authToken={authAccessToken}
                companyId={activeCompanyId}
                customerId={customer.id}
                readOnly={readOnly}
              />
            )}
            {canSeeDocuments && activeCompanyId && authAccessToken && (
              <CustomerDocuments
                authToken={authAccessToken}
                companyId={activeCompanyId}
                customerId={customer.id}
                customerName={customer.name}
                readOnly={readOnly}
              />
            )}
            </>
          )}
          {tab === 'dados' && (
            <>
            <div className="space-y-4 rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
              {saved && (
                <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-xs font-medium text-green-700">
                  <Check className="h-4 w-4" /> Alterações salvas.
                </div>
              )}
              <CustomerForm
                initial={customer}
                disabled={readOnly}
                saving={saving}
                submitLabel="Salvar alterações"
                onValidationError={(message) => {
                  setSaved(false);
                  setError(message);
                }}
                onSubmit={save}
              />
            </div>
            {canSeePriceTable && <CustomerPriceTable customerId={customer.id} disabled={readOnly} />}
            </>
          )}
          {tab === 'agendamentos' && (
            <CustomerAppointmentsTab state={appointments.data} loading={appointments.loading} error={appointments.error} />
          )}
          {tab === 'debitos' && canSeeDebits && <CustomerDebitsTab customerId={customer.id} />}
          {tab === 'orcamentos' && canSeeQuotes && activeCompanyId && authAccessToken && (
            <CustomerQuotes
              authToken={authAccessToken}
              companyId={activeCompanyId}
              customerId={customer.id}
              readOnly={readOnly}
            />
          )}
          {tab === 'servicos' && canSeeServices && activeCompanyId && authAccessToken && (
            <CustomerQuotes
              authToken={authAccessToken}
              companyId={activeCompanyId}
              customerId={customer.id}
              readOnly={readOnly}
            />
          )}
          {tab === 'questionario' && activeCompanyId && authAccessToken && (
            <CustomerQuestionnaires
              authToken={authAccessToken}
              companyId={activeCompanyId}
              customerId={customer.id}
              readOnly={readOnly}
            />
          )}
          {tab === 'imagens' && activeCompanyId && authAccessToken && (
            <CustomerPhotos
              authToken={authAccessToken}
              companyId={activeCompanyId}
              customerId={customer.id}
              readOnly={readOnly}
            />
          )}
        </>
      )}
    </section>
  );
}
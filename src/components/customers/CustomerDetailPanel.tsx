import React, { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArchiveRestore, ArchiveX, ArrowLeft, Check, Loader2 } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import type { Customer } from '../../types';
import { CustomerForm } from './CustomerForm';
import { HealthDataNotice } from './HealthDataNotice';
import { fetchCustomer, updateCustomerRequest, type CustomerWritePayload } from './customersApi';

export function CustomerDetailPanel({ customerId }: { customerId: string }) {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace, currentWorkspaceRole } = useSession();
  const { key: verticalKey, data: vertical } = useVertical();

  const canWrite =
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech';

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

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

  if (!isAuthenticatedWorkspace) {
    return (
      <section className="space-y-4">
        {backLink}
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Você está no modo demonstração. Entre com uma conta e abra uma empresa para ver cadastros reais.
        </div>
      </section>
    );
  }

  const readOnly = !canWrite || Boolean(customer?.anonymized);

  return (
    <section className="space-y-4">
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
        <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-gray-900">{customer.name}</h2>
              <p className="text-xs text-gray-500">
                {customer.status === 'archived' ? (customer.anonymized ? 'Anonimizado' : 'Arquivado') : 'Ativo'}
              </p>
            </div>
            {canWrite && !customer.anonymized && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void save({ status: customer.status === 'active' ? 'archived' : 'active' })}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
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
      )}
    </section>
  );
}

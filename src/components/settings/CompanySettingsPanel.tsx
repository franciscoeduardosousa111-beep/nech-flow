import React, { useEffect, useState } from 'react';
import { Building2, Check, ImagePlus, Loader2, Save } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import { isVerticalKey, verticalList, type VerticalKey } from '../../config/verticals';
import type { CompanySettings } from '../../types';

type FormState = {
  name: string;
  vertical: VerticalKey;
  display_name: string;
  document: string;
  responsible_name: string;
  opening_time: string;
  closing_time: string;
  timezone: string;
};

const TIMEZONES: Array<{ value: string; label: string }> = [
  { value: 'America/Sao_Paulo', label: 'Brasília — America/Sao_Paulo (UTC−3)' },
  { value: 'America/Fortaleza', label: 'Fortaleza — America/Fortaleza (UTC−3)' },
  { value: 'America/Recife', label: 'Recife — America/Recife (UTC−3)' },
  { value: 'America/Belem', label: 'Belém — America/Belem (UTC−3)' },
  { value: 'America/Cuiaba', label: 'Cuiabá — America/Cuiaba (UTC−4)' },
  { value: 'America/Campo_Grande', label: 'Campo Grande — America/Campo_Grande (UTC−4)' },
  { value: 'America/Manaus', label: 'Manaus — America/Manaus (UTC−4)' },
  { value: 'America/Porto_Velho', label: 'Porto Velho — America/Porto_Velho (UTC−4)' },
  { value: 'America/Rio_Branco', label: 'Rio Branco — America/Rio_Branco (UTC−5)' },
  { value: 'America/Noronha', label: 'Fernando de Noronha — America/Noronha (UTC−2)' },
];

function toForm(s: CompanySettings): FormState {
  return {
    name: s.name,
    vertical: s.vertical,
    display_name: s.display_name ?? '',
    document: s.document ?? '',
    responsible_name: s.responsible_name ?? '',
    opening_time: s.opening_time ?? '',
    closing_time: s.closing_time ?? '',
    timezone: s.timezone,
  };
}

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500';
const labelClass = 'block space-y-1.5 text-xs font-semibold text-gray-700';

export function CompanySettingsPanel() {
  const {
    authAccessToken,
    activeCompanyId,
    activeWorkspace,
    setActiveWorkspace,
    isAuthenticatedWorkspace,
    currentWorkspaceRole,
  } = useSession();
  const { key: verticalKey, isFromCompany, setDemoVertical } = useVertical();

  const canEdit = currentWorkspaceRole === 'company_admin' || currentWorkspaceRole === 'superadmin_nech';

  const [loaded, setLoaded] = useState<CompanySettings | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Carrega os dados cadastrais da empresa aberta.
  useEffect(() => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId) {
      setLoaded(null);
      setForm(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSaved(false);
    fetch(`/api/companies/${encodeURIComponent(activeCompanyId)}/settings`, {
      headers: { Authorization: `Bearer ${authAccessToken}` },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Não foi possível carregar os dados da empresa.');
        if (cancelled) return;
        setLoaded(data as CompanySettings);
        setForm(toForm(data as CompanySettings));
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || 'Falha ao carregar os dados da empresa.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticatedWorkspace, authAccessToken, activeCompanyId]);

  const change = (field: keyof FormState, value: string) => {
    setForm((current) => (current ? { ...current, [field]: value } : current));
    setSaved(false);
    setError(null);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form || !loaded || !authAccessToken || !activeCompanyId || !canEdit) return;

    if (form.name.trim().length < 2) {
      setError('O nome da empresa deve ter pelo menos 2 caracteres.');
      return;
    }
    if (form.opening_time && form.closing_time && form.opening_time >= form.closing_time) {
      setError('O horário de abertura deve ser anterior ao de fechamento.');
      return;
    }

    // Envia só o que mudou.
    const original = toForm(loaded);
    const patch: Record<string, string | null> = {};
    (Object.keys(form) as Array<keyof FormState>).forEach((field) => {
      if (form[field] !== original[field]) {
        const value = form[field];
        const clearable = field !== 'name' && field !== 'vertical' && field !== 'timezone';
        patch[field] = clearable && value.trim() === '' ? null : value;
      }
    });
    if (Object.keys(patch).length === 0) {
      setError('Nenhuma alteração para salvar.');
      return;
    }

    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch(`/api/companies/${encodeURIComponent(activeCompanyId)}/settings`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authAccessToken}`,
        },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Não foi possível salvar as alterações.');

      const next = data as CompanySettings;
      setLoaded(next);
      setForm(toForm(next));
      setSaved(true);
      // Mantém o espaço da empresa (menu, faixa, vertical) em sincronia com o que foi salvo.
      if (activeWorkspace?.company) {
        setActiveWorkspace({
          ...activeWorkspace,
          company: {
            ...activeWorkspace.company,
            name: next.name,
            vertical: next.vertical,
            display_name: next.display_name,
            document: next.document,
            responsible_name: next.responsible_name,
            opening_time: next.opening_time,
            closing_time: next.closing_time,
            timezone: next.timezone,
          },
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Falha ao salvar as alterações.');
    } finally {
      setSaving(false);
    }
  };

  const verticalSelect = (value: VerticalKey, onChange: (v: VerticalKey) => void, disabled: boolean) => (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => {
        if (isVerticalKey(e.target.value)) onChange(e.target.value);
      }}
      className={inputClass}
    >
      {verticalList.map((v) => (
        <option key={v.id} value={v.id}>
          {v.nome}
        </option>
      ))}
    </select>
  );

  // Modo demonstração: sem empresa real aberta.
  if (!isAuthenticatedWorkspace) {
    return (
      <section className="space-y-5">
        <Header />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Você está no modo demonstração. Entre com uma conta e abra uma empresa para editar os dados reais. Aqui você
          só pode escolher o segmento de demonstração, que vale apenas neste navegador.
        </div>
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <label className={labelClass}>
            Segmento (demonstração)
            {verticalSelect(verticalKey, setDemoVertical, false)}
          </label>
        </div>
      </section>
    );
  }

  const timezoneOptions =
    form && !TIMEZONES.some((t) => t.value === form.timezone)
      ? [...TIMEZONES, { value: form.timezone, label: form.timezone }]
      : TIMEZONES;

  return (
    <section className="space-y-5">
      <Header />

      {!canEdit && (
        <div className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-700">
          Somente administradores da empresa podem alterar estes dados. Você pode apenas consultá-los.
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando dados da empresa…
        </div>
      )}

      {form && (
        <form onSubmit={handleSave} className="space-y-6 rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="grid gap-6 lg:grid-cols-[1fr_220px]">
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>
                  Nome da empresa
                  <input
                    className={inputClass}
                    value={form.name}
                    disabled={!canEdit || saving}
                    maxLength={120}
                    onChange={(e) => change('name', e.target.value)}
                  />
                </label>
                <label className={labelClass}>
                  Documento (CNPJ ou CPF)
                  <input
                    className={inputClass}
                    value={form.document}
                    disabled={!canEdit || saving}
                    maxLength={32}
                    onChange={(e) => change('document', e.target.value)}
                  />
                </label>
                <label className={labelClass}>
                  Nome usado nas comunicações
                  <input
                    className={inputClass}
                    value={form.display_name}
                    disabled={!canEdit || saving}
                    maxLength={120}
                    onChange={(e) => change('display_name', e.target.value)}
                  />
                </label>
                <label className={labelClass}>
                  Responsável
                  <input
                    className={inputClass}
                    value={form.responsible_name}
                    disabled={!canEdit || saving}
                    maxLength={120}
                    onChange={(e) => change('responsible_name', e.target.value)}
                  />
                </label>
                <label className={`${labelClass} sm:col-span-2`}>
                  Segmento do negócio
                  {verticalSelect(form.vertical, (v) => change('vertical', v), !canEdit || saving)}
                </label>
              </div>

              <div>
                <div className="mb-3 border-t border-gray-100 pt-5">
                  <h3 className="font-display text-lg font-bold text-gray-900">Horário de funcionamento</h3>
                  <p className="text-xs text-gray-500">Abertura, fechamento e fuso horário</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className={labelClass}>
                    Abertura
                    <input
                      type="time"
                      className={inputClass}
                      value={form.opening_time}
                      disabled={!canEdit || saving}
                      onChange={(e) => change('opening_time', e.target.value)}
                    />
                  </label>
                  <label className={labelClass}>
                    Fechamento
                    <input
                      type="time"
                      className={inputClass}
                      value={form.closing_time}
                      disabled={!canEdit || saving}
                      onChange={(e) => change('closing_time', e.target.value)}
                    />
                  </label>
                  <label className={`${labelClass} sm:col-span-2`}>
                    Fuso horário
                    <select
                      className={inputClass}
                      value={form.timezone}
                      disabled={!canEdit || saving}
                      onChange={(e) => change('timezone', e.target.value)}
                    >
                      {timezoneOptions.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            </div>

            <aside className="space-y-2">
              <span className="block text-xs font-semibold text-gray-700">Logo da empresa</span>
              <div className="flex h-32 items-center justify-center rounded-2xl border-2 border-dashed border-gray-300 bg-gray-50 text-gray-400">
                <ImagePlus className="h-8 w-8" />
              </div>
              <p className="text-[11px] text-gray-500">Em breve. O envio de logo ainda não está disponível.</p>
            </aside>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-gray-100 pt-4">
            <span role="status" className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              {saved && (
                <>
                  <Check className="h-4 w-4" /> Alterações salvas
                </>
              )}
            </span>
            <button
              type="submit"
              disabled={!canEdit || saving}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Salvar alterações
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function Header() {
  return (
    <div className="flex items-end justify-between gap-3">
      <div>
        <p className="text-xs font-medium text-gray-500">Seu negócio, do seu jeito</p>
        <h2 className="font-display text-3xl font-bold text-gray-900">Dados da empresa</h2>
        <p className="mt-1 text-xs text-gray-500">Identificação, segmento e funcionamento</p>
      </div>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
        <Building2 className="h-5 w-5" />
      </span>
    </div>
  );
}

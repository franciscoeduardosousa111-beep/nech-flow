import React, { useEffect, useState } from 'react';
import { Check, ImagePlus, Loader2, Save } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import { isVerticalKey, verticalList, type VerticalKey } from '../../config/verticals';
import type { CompanySettings } from '../../types';
import { Button } from '../ui/custom/Button';
import { Card } from '../ui/custom/Card';
import { Input } from '../ui/custom/Input';
import { SectionHeading } from '../ui/custom/PageHeading';
import { Select } from '../ui/custom/Select';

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

// Campo bloqueado continua legível (só leitura para quem não é administrador).
const READ_ONLY = 'disabled:!opacity-100 disabled:!bg-gray-100 disabled:!text-gray-500';
const SELECT_CLASS = `!appearance-auto !pr-3 ${READ_ONLY}`;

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

const VERTICAL_OPTIONS = verticalList.map((v) => ({ value: v.id, label: v.nome }));

export function CompanySettingsPanel() {
  const {
    authAccessToken,
    activeCompanyId,
    activeWorkspace,
    setActiveWorkspace,
    isAuthenticatedWorkspace,
    currentWorkspaceRole,
  } = useSession();
  const { key: verticalKey, setDemoVertical } = useVertical();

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

  // Modo demonstração: sem empresa real aberta.
  if (!isAuthenticatedWorkspace) {
    return (
      <section className="space-y-5">
        <Header />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Você está no modo demonstração. Entre com uma conta e abra uma empresa para editar os dados reais. Aqui você
          só pode escolher o segmento de demonstração, que vale apenas neste navegador.
        </div>
        <Card className="!p-6">
          <Select
            label="Segmento (demonstração)"
            options={VERTICAL_OPTIONS}
            value={verticalKey}
            className="!appearance-auto !pr-3"
            onChange={(e) => {
              if (isVerticalKey(e.target.value)) setDemoVertical(e.target.value);
            }}
          />
        </Card>
      </section>
    );
  }

  const timezoneOptions =
    form && !TIMEZONES.some((t) => t.value === form.timezone)
      ? [...TIMEZONES, { value: form.timezone, label: form.timezone }]
      : TIMEZONES;

  const locked = !canEdit || saving;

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
        <Card className="!p-6">
          <form onSubmit={handleSave} className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-[1fr_220px]">
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Nome da empresa"
                    className={READ_ONLY}
                    value={form.name}
                    disabled={locked}
                    maxLength={120}
                    onChange={(e) => change('name', e.target.value)}
                  />
                  <Input
                    label="Documento (CNPJ ou CPF)"
                    className={READ_ONLY}
                    value={form.document}
                    disabled={locked}
                    maxLength={32}
                    onChange={(e) => change('document', e.target.value)}
                  />
                  <Input
                    label="Nome usado nas comunicações"
                    className={READ_ONLY}
                    value={form.display_name}
                    disabled={locked}
                    maxLength={120}
                    onChange={(e) => change('display_name', e.target.value)}
                  />
                  <Input
                    label="Responsável"
                    className={READ_ONLY}
                    value={form.responsible_name}
                    disabled={locked}
                    maxLength={120}
                    onChange={(e) => change('responsible_name', e.target.value)}
                  />
                  <div className="sm:col-span-2">
                    <Select
                      label="Segmento do negócio"
                      options={VERTICAL_OPTIONS}
                      value={form.vertical}
                      disabled={locked}
                      className={SELECT_CLASS}
                      onChange={(e) => {
                        if (isVerticalKey(e.target.value)) change('vertical', e.target.value);
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-3 border-t border-gray-100 pt-5">
                    <h3 className="font-display text-lg font-semibold text-gray-900">Horário de funcionamento</h3>
                    <p className="text-xs text-gray-500">Abertura, fechamento e fuso horário</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Abertura"
                      type="time"
                      className={READ_ONLY}
                      value={form.opening_time}
                      disabled={locked}
                      onChange={(e) => change('opening_time', e.target.value)}
                    />
                    <Input
                      label="Fechamento"
                      type="time"
                      className={READ_ONLY}
                      value={form.closing_time}
                      disabled={locked}
                      onChange={(e) => change('closing_time', e.target.value)}
                    />
                    <div className="sm:col-span-2">
                      <Select
                        label="Fuso horário"
                        options={timezoneOptions}
                        value={form.timezone}
                        disabled={locked}
                        className={SELECT_CLASS}
                        onChange={(e) => change('timezone', e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <aside className="space-y-2">
                <span className="block text-xs font-medium text-gray-700">Logo da empresa</span>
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
              <Button type="submit" variant="primary" isLoading={saving} disabled={!canEdit}>
                {!saving && <Save className="h-4 w-4" />}
                Salvar alterações
              </Button>
            </div>
          </form>
        </Card>
      )}
    </section>
  );
}

function Header() {
  return <SectionHeading title="Dados da empresa" subtitle="Identificação, segmento e funcionamento" />;
}

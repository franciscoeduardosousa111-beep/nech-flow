import React from 'react';
import { X, CheckCircle2, AlertCircle, Loader2, MessageSquare } from 'lucide-react';
import type { RespostasQuiz } from './quizDiagnostico';
import { enviarLead, type EnviarLeadInput } from './leadCapture';

type LeadFormStatus = 'idle' | 'submitting' | 'success' | 'error';

interface LeadFormProps {
  /** Dados do diagnóstico (preenchidos automaticamente) */
  respostas: RespostasQuiz;
  resultadoModulos: string[]; // chaves dos módulos recomendados
  /** Callback ao fechar o formulário (sucesso ou cancelar) */
  onClose: () => void;
}

export function LeadForm({ respostas, resultadoModulos, onClose }: LeadFormProps) {
  const [status, setStatus] = React.useState<LeadFormStatus>('idle');
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [formData, setFormData] = React.useState({
    name: '',
    whatsapp: '',
    message: '',
    consent: false,
    // honeypot (escondido via CSS)
    website: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      setFormData(prev => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
    if (status === 'error') setErrorMsg(null);
  };

  const onlyDigits = (v: string) => v.replace(/\D/g, '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setErrorMsg(null);

    // Sanitiza WhatsApp: só dígitos
    const whatsappDigits = onlyDigits(formData.whatsapp);

    const input: EnviarLeadInput = {
      name: formData.name.trim(),
      whatsapp: whatsappDigits,
      message: formData.message.trim() || undefined,
      consent: formData.consent,
      diagnosticData: {
        sector: respostas.setor,
        team_size: respostas.tamanho,
        recommended_modules: resultadoModulos,
      },
    };

    const result = await enviarLead(input);

    if (result.ok) {
      setStatus('success');
      // Fecha após 3 segundos
      setTimeout(() => onClose(), 3000);
    } else {
      setStatus('error');
      setErrorMsg(result.error || 'Erro ao enviar. Tente novamente.');
    }
  };

  if (status === 'success') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="lead-success-title">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 mx-auto mb-4">
            <CheckCircle2 className="h-8 w-8 text-emerald-600" strokeWidth={2.5} />
          </div>
          <h2 id="lead-success-title" className="text-xl font-bold text-gray-900">Interesse registrado!</h2>
          <p className="mt-2 text-gray-600">
            Obrigado, <strong>{formData.name}</strong>. Nossa equipe vai te chamar no WhatsApp
            <strong>{formData.whatsapp.replace(/(\d{2})(\d{4,5})(\d{4})/, '($1) $2-$3')}</strong>
            em breve para conversar sobre o Nech Flow.
          </p>
          <p className="mt-4 text-sm text-gray-500">Fechando automaticamente...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="lead-form-title">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2 id="lead-form-title" className="text-lg font-bold text-gray-900">Quero isso no meu negócio</h2>
            <p className="mt-1 text-sm text-gray-500">Preencha rápido e a gente te chama no WhatsApp.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={status === 'submitting'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors disabled:opacity-50"
            aria-label="Fechar formulário"
          >
            <X className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>

        {/* Resumo do diagnóstico */}
        <div className="mb-6 rounded-xl bg-indigo-50 border border-indigo-100 p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-indigo-700 mb-2">
            <MessageSquare className="h-4 w-4" strokeWidth={2.5} />
            <span>Seu diagnóstico</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {resultadoModulos.map(modulo => (
              <span key={modulo} className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                {modulo}
              </span>
            ))}
          </div>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Honeypot - escondido visualmente */}
          <input
            type="text"
            name="website"
            value={formData.website}
            onChange={handleChange}
            tabIndex={-1}
            autoComplete="off"
            style={{ position: 'absolute', left: '-9999px', opacity: 0, pointerEvents: 'none' }}
            aria-hidden="true"
          />

          {/* Nome */}
          <div>
            <label htmlFor="lead-name" className="block text-sm font-semibold text-gray-700 mb-1.5">
              Seu nome <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="lead-name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              minLength={2}
              maxLength={120}
              placeholder="João Silva"
              disabled={status === 'submitting'}
              className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
              autoComplete="name"
              autoFocus
            />
          </div>

          {/* WhatsApp */}
          <div>
            <label htmlFor="lead-whatsapp" className="block text-sm font-semibold text-gray-700 mb-1.5">
              WhatsApp com DDD <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              id="lead-whatsapp"
              name="whatsapp"
              value={formData.whatsapp}
              onChange={handleChange}
              required
              placeholder="(11) 99999-9999"
              disabled={status === 'submitting'}
              className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
              autoComplete="tel"
              inputMode="tel"
            />
            <p className="mt-1 text-xs text-gray-500">Apenas números. Ex: 11999999999</p>
          </div>

          {/* Mensagem opcional */}
          <div>
            <label htmlFor="lead-message" className="block text-sm font-semibold text-gray-700 mb-1.5">
              Mensagem (opcional)
            </label>
            <textarea
              id="lead-message"
              name="message"
              value={formData.message}
              onChange={handleChange}
              rows={3}
              maxLength={500}
              placeholder="Conte brevemente o que você precisa ou quando prefere ser chamado..."
              disabled={status === 'submitting'}
              className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed resize-none"
            />
            <p className="mt-1 text-xs text-gray-500 text-right">{formData.message.length}/500</p>
          </div>

          {/* Consentimento LGPD */}
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                name="consent"
                checked={formData.consent}
                onChange={handleChange}
                required
                disabled={status === 'submitting'}
                className="flex h-4.5 w-4.5 shrink-0 mt-0.5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
              />
              <div className="text-sm text-gray-700 leading-relaxed">
                <strong>Concordo em ser contatado(a) pelo Nech Flow sobre esta demonstração.</strong>
                <span className="text-gray-500"> Seus dados são usados apenas para nossa equipe entrar em contato. Não compartilhamos com terceiros. Veja nossa Política de Privacidade.</span>
              </div>
            </label>
          </div>

          {/* Erro */}
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
              <AlertCircle className="h-4 w-4 flex-shrink-0" strokeWidth={2.5} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Botões */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={status === 'submitting'}
              className="flex-1 rounded-xl border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={status === 'submitting' || !formData.consent}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-indigo-700 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-700/25"
            >
              {status === 'submitting' ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.5} />
                  <span>Enviando...</span>
                </>
              ) : (
                'Enviar e ser chamado no WhatsApp'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
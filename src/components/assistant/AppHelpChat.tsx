import React from 'react';
import { Check, Send, Sparkles } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { askAppAssistant, type AppAssistantTurnInput } from '../../app/onboardingApi';
import { proposableFieldLabel, proposableFieldMax, type ProposableFieldKey } from '../../lib/appAssistantFields';
import { useTour } from '../onboarding/TourProvider';
import { Button, Card } from '../ui/custom';
import type { BusinessConfig } from '../../types';

type ProposalStatus = 'idle' | 'saving' | 'applied' | 'ignored' | 'error';

interface ProposalItem {
  field: ProposableFieldKey;
  value: string;
  status: ProposalStatus;
  error?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  proposals?: ProposalItem[];
}

const GREETING =
  'Oi! Eu ajudo você a usar o app e a configurar o seu atendente. Pergunte como fazer qualquer coisa ou me conte sobre o seu negócio (preços, horário de funcionamento, endereço...). Eu mostro o que vou preencher e só grava quando você clicar em Aplicar.';

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** Chat de ajuda com o app: tira dúvidas de uso e propõe preenchimentos da base de conhecimento. */
export function AppHelpChat() {
  const { authAccessToken, activeCompanyId, activeBusinessConfig, handleSaveCompanyConfig, canEditAgentConfig } = useSession();
  const tour = useTour();

  const [messages, setMessages] = React.useState<ChatMessage[]>([
    { id: 'm0', role: 'assistant', text: GREETING },
  ]);
  const [input, setInput] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [chatError, setChatError] = React.useState<string | null>(null);

  const idRef = React.useRef(1);
  const endRef = React.useRef<HTMLDivElement | null>(null);
  const configKey = JSON.stringify(activeBusinessConfig);
  const latestConfig = React.useRef<BusinessConfig>(activeBusinessConfig);
  React.useEffect(() => {
    latestConfig.current = activeBusinessConfig;
    // Depende do conteúdo (não do objeto): o objeto novo a cada render não deve zerar nada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configKey]);

  React.useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [messages, sending]);

  const nextId = () => `m${idRef.current++}`;

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || sending || !authAccessToken || !activeCompanyId) return;
    const history: AppAssistantTurnInput[] = messages
      .filter((m) => m.id !== 'm0')
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.text }));
    setMessages((prev) => [...prev, { id: nextId(), role: 'user', text }]);
    setInput('');
    setChatError(null);
    setSending(true);
    try {
      const result = await askAppAssistant(authAccessToken, activeCompanyId, { message: text, history });
      const proposals: ProposalItem[] =
        canEditAgentConfig && result.canConfigure
          ? (result.proposals || []).map((p) => ({ field: p.field, value: p.value, status: 'idle' as const }))
          : [];
      setMessages((prev) => [...prev, { id: nextId(), role: 'assistant', text: result.reply, proposals }]);
    } catch (err: any) {
      setChatError(err?.message || 'Não consegui falar com o assistente agora. Tente de novo.');
    } finally {
      setSending(false);
    }
  };

  const patchProposal = (messageId: string, field: ProposableFieldKey, patch: Partial<ProposalItem>) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.proposals
          ? { ...m, proposals: m.proposals.map((p) => (p.field === field ? { ...p, ...patch } : p)) }
          : m
      )
    );
  };

  // Aplica uma ou várias propostas de uma vez, numa única gravação (cria uma versão nova da configuração).
  const apply = async (messageId: string, fields: ProposableFieldKey[]) => {
    const message = messages.find((m) => m.id === messageId);
    if (!message?.proposals) return;
    const chosen = message.proposals.filter((p) => fields.includes(p.field) && (p.status === 'idle' || p.status === 'error'));
    if (chosen.length === 0) return;
    for (const p of chosen) patchProposal(messageId, p.field, { status: 'saving', error: undefined });
    try {
      const next = { ...latestConfig.current } as BusinessConfig;
      for (const p of chosen) {
        (next as unknown as Record<string, string>)[p.field] = p.value.trim().slice(0, proposableFieldMax(p.field));
      }
      const saved = await handleSaveCompanyConfig(next);
      latestConfig.current = saved;
      for (const p of chosen) patchProposal(messageId, p.field, { status: 'applied' });
    } catch (err: any) {
      for (const p of chosen) {
        patchProposal(messageId, p.field, { status: 'error', error: err?.message || 'Não foi possível salvar. Tente de novo.' });
      }
    }
  };

  const currentValue = (field: ProposableFieldKey): string => {
    const raw = (activeBusinessConfig as unknown as Record<string, unknown>)[field];
    return typeof raw === 'string' ? raw.trim() : '';
  };

  const quick = canEditAgentConfig
    ? ['Quero configurar meu atendente', 'Como funciona cada tela do app?']
    : ['Como funciona cada tela do app?', 'Como o atendente responde meus clientes?'];
  const onlyGreeting = messages.length === 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-gray-600">
          Tire dúvidas sobre o app e, se for administrador, configure o atendente conversando.
        </p>
        {tour.available && (
          <Button type="button" variant="default" size="sm" onClick={tour.startTour}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Refazer o tour guiado
          </Button>
        )}
      </div>

      <Card className="!p-4 sm:!p-5">
        <div role="log" aria-live="polite" aria-label="Conversa com o assistente de ajuda" className="max-h-[28rem] space-y-3 overflow-y-auto pr-1">
          {messages.map((m) => (
            <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              <div className={m.role === 'user' ? 'max-w-[85%]' : 'w-full max-w-[92%]'}>
                <div
                  className={`whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user' ? 'bg-indigo-700 text-white' : 'bg-gray-100 text-gray-900'
                  }`}
                >
                  {m.text}
                </div>

                {m.proposals && m.proposals.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {m.proposals.map((p) => {
                      const current = currentValue(p.field);
                      const done = p.status === 'applied' || p.status === 'ignored';
                      return (
                        <div key={p.field} className="rounded-2xl border border-indigo-200 bg-white p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-gray-900">{proposableFieldLabel(p.field)}</span>
                            {p.status === 'applied' && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                <Check className="h-3.5 w-3.5" aria-hidden="true" /> Aplicado
                              </span>
                            )}
                            {p.status === 'ignored' && <span className="text-xs text-gray-500">Ignorado</span>}
                          </div>
                          {p.status !== 'applied' && (
                            <p className="mt-1 text-[11px] text-gray-500">
                              Agora: {current ? clip(current.replace(/\n/g, ' / '), 120) : 'vazio'}
                            </p>
                          )}
                          <label className="sr-only" htmlFor={`proposal-${m.id}-${p.field}`}>
                            Novo valor de {proposableFieldLabel(p.field)}
                          </label>
                          <textarea
                            id={`proposal-${m.id}-${p.field}`}
                            value={p.value}
                            maxLength={proposableFieldMax(p.field)}
                            rows={Math.min(6, Math.max(2, p.value.split('\n').length))}
                            disabled={done || p.status === 'saving'}
                            onChange={(e) => patchProposal(m.id, p.field, { value: e.target.value })}
                            className="mt-1.5 w-full resize-y rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-900 focus:border-indigo-500 focus:outline-none disabled:opacity-70"
                          />
                          {p.status === 'error' && <p className="mt-1 text-xs font-medium text-red-700">{p.error}</p>}
                          {!done && (
                            <div className="mt-2 flex items-center gap-2">
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                disabled={p.status === 'saving' || !p.value.trim()}
                                onClick={() => void apply(m.id, [p.field])}
                              >
                                {p.status === 'saving' ? 'Salvando…' : 'Aplicar'}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={p.status === 'saving'}
                                onClick={() => patchProposal(m.id, p.field, { status: 'ignored' })}
                              >
                                Ignorar
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {m.proposals.filter((p) => p.status === 'idle' || p.status === 'error').length > 1 && (
                      <Button
                        type="button"
                        variant="brand"
                        size="sm"
                        onClick={() =>
                          void apply(
                            m.id,
                            m.proposals!.filter((p) => p.status === 'idle' || p.status === 'error').map((p) => p.field)
                          )
                        }
                      >
                        Aplicar tudo
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-gray-100 px-4 py-2.5 text-sm text-gray-600">Pensando…</div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {chatError && (
          <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {chatError}
          </p>
        )}

        {onlyGreeting && (
          <div className="mt-3 flex flex-wrap gap-2">
            {quick.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => void send(q)}
                className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 flex items-end gap-2">
          <label className="sr-only" htmlFor="app-help-input">
            Sua dúvida ou resposta
          </label>
          <textarea
            id="app-help-input"
            value={input}
            maxLength={1500}
            rows={2}
            placeholder="Escreva sua dúvida ou conte algo do seu negócio…"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            className="min-h-[44px] flex-1 resize-none rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
          />
          <Button type="button" variant="primary" disabled={sending || !input.trim()} onClick={() => void send(input)}>
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Enviar
          </Button>
        </div>
      </Card>
    </div>
  );
}

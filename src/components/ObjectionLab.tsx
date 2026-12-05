import React, { useState } from 'react';
import {
  ShieldAlert,
  Sparkles,
  ArrowRight,
  Bot,
  Play,
  CheckCircle,
  HelpCircle,
  Zap,
  MessageSquareQuote,
  Lightbulb,
  Copy,
  Check,
  AlertTriangle
} from 'lucide-react';
import { AIMetaInfo, BusinessConfig, ObjectionTestScenario } from '../types';
import { OBJECTION_SCENARIOS } from '../data/presets';
import { Button } from './ui/custom/Button';
import { Card } from './ui/custom/Card';
import { Input } from './ui/custom/Input';
import { EmptyState } from './ui/custom/EmptyState';

interface ObjectionLabProps {
  businessConfig: BusinessConfig;
  onSendToChat: (prompt: string) => void;
}

export function ObjectionLab({ businessConfig, onSendToChat }: ObjectionLabProps) {
  const [selectedScenario, setSelectedScenario] = useState<ObjectionTestScenario>(OBJECTION_SCENARIOS[0]);
  const [customObjection, setCustomObjection] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ reply: string; analysis: any; meta?: AIMetaInfo } | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleRunTest = async (scenarioToTest?: ObjectionTestScenario, customText?: string) => {
    const scenario = scenarioToTest || selectedScenario;
    const textPrompt = (customText || (scenarioToTest ? scenarioToTest.customerPrompt : customObjection || scenario.customerPrompt)).trim();

    if (!textPrompt) return;
    if (textPrompt.length > 2000) {
      setTestError('A objeção excede o limite de 2.000 caracteres.');
      return;
    }

    setIsTesting(true);
    setTestResult(null);
    setTestError(null);

    const callTestApi = async (targetBusinessId: string) => {
      return fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: targetBusinessId,
          messages: [{ role: 'user', content: textPrompt }],
        }),
      });
    };

    try {
      let response = await callTestApi(businessConfig.id);

      if (response.status === 404) {
        const errBody = await response.json().catch(() => ({}));
        if (errBody?.code === 'CONFIG_NOT_FOUND') {
          const syncRes = await fetch('/api/test-configs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ config: businessConfig }),
          });
          if (syncRes.ok) {
            const syncData = await syncRes.json();
            response = await callTestApi(syncData.config.id);
          }
        }
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || 'Erro ao rodar teste');
      }
      setTestResult(data);
    } catch (err: any) {
      console.warn('Erro ao processar teste de objeção:', err);
      setTestError(err?.message || 'Erro ao executar simulação no servidor.');
    } finally {
      setIsTesting(false);
    }
  };

  const copyResult = () => {
    if (!testResult?.reply) return;
    navigator.clipboard.writeText(testResult.reply);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho do laboratório */}
      <Card>
        <div className="flex items-center gap-3 border-b border-gray-200 pb-4 mb-4">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-bold text-gray-900 text-lg">Laboratório de quebra de objeções</h3>
            <p className="text-xs text-gray-500">
              Teste como o atendente contorna as maiores travas de venda, com a abordagem consultiva.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200">
            <div className="text-emerald-700 font-bold mb-1 flex items-center gap-1.5">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> 1. Sem discussão
            </div>
            <p className="text-gray-600">
              Nunca contra-ataca o cliente. Valida a preocupação com empatia imediata.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200">
            <div className="text-amber-700 font-bold mb-1 flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-amber-600" /> 2. Descoberta da raiz
            </div>
            <p className="text-gray-600">
              Faz perguntas cirúrgicas para entender se é preço total, falta de valor ou prioridade.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200">
            <div className="text-indigo-700 font-bold mb-1 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-indigo-600" /> 3. Condução segura
            </div>
            <p className="text-gray-600">
              Apresenta diferenciais reais, garantias oficiais e direciona para o próximo passo.
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Cenários (5 colunas) */}
        <Card className="lg:col-span-5 space-y-3">
          <h4 className="font-bold text-gray-900 text-sm mb-2 flex items-center justify-between">
            <span>Cenários de objeção prontos</span>
            <span className="text-[11px] text-gray-500 font-normal">Selecione para testar</span>
          </h4>

          <div className="space-y-2">
            {OBJECTION_SCENARIOS.map((scenario) => {
              const isSelected = selectedScenario.id === scenario.id;
              return (
                <button
                  type="button"
                  key={scenario.id}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedScenario(scenario);
                    handleRunTest(scenario);
                  }}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    isSelected
                      ? 'bg-amber-50 border-amber-300 text-gray-900 shadow-xs'
                      : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-xs text-amber-800">{scenario.title}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white text-gray-600 border border-gray-200">
                      {scenario.category}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 italic">"{scenario.customerPrompt}"</p>
                </button>
              );
            })}
          </div>

          {/* Objeção personalizada */}
          <div className="pt-3 border-t border-gray-200">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="Ou digite uma objeção personalizada do seu cliente:"
                  type="text"
                  value={customObjection}
                  onChange={(e) => setCustomObjection(e.target.value)}
                  placeholder="Ex: Não confio em comprar online, já tive problemas..."
                  onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                    if (e.key === 'Enter') handleRunTest(undefined, customObjection);
                  }}
                />
              </div>
              <Button
                variant="primary"
                onClick={() => handleRunTest(undefined, customObjection)}
                disabled={isTesting || !customObjection.trim()}
                aria-label="Executar objeção personalizada"
                className="!min-h-[40px]"
              >
                <Play className="w-4 h-4 fill-current" />
              </Button>
            </div>
          </div>
        </Card>

        {/* Resultado e análise (7 colunas) */}
        <div className="lg:col-span-7 space-y-4">
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 pb-3">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-indigo-600 font-bold">
                  Tática esperada
                </span>
                <h4 className="font-display font-bold text-gray-900 text-base mt-0.5">{selectedScenario.title}</h4>
              </div>
              <Button
                variant="primary"
                onClick={() => handleRunTest()}
                disabled={isTesting}
                className="shrink-0"
              >
                {isTesting ? (
                  <>
                    <Sparkles className="w-4 h-4 animate-spin" /> Testando...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" /> Executar simulação
                  </>
                )}
              </Button>
            </div>

            <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 space-y-2.5 text-xs">
              <div className="flex items-start gap-2">
                <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-gray-900">Contexto do cenário:</span>
                  <p className="text-gray-600 mt-0.5">{selectedScenario.contextHint}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-200 flex items-start gap-2">
                <MessageSquareQuote className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-gray-900">Abordagem esperada:</span>
                  <p className="text-gray-700 mt-0.5">{selectedScenario.expectedTactic}</p>
                </div>
              </div>
            </div>
          </Card>

          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3">
              <span className="text-xs font-bold text-gray-700 flex items-center gap-2">
                <Bot className="w-4 h-4 text-indigo-600" />
                <span>Resposta do atendente para "{businessConfig.nomeEmpresa}"</span>
              </span>
              {testResult && (
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={copyResult}>
                    {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? 'Copiado' : 'Copiar'}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => onSendToChat(customObjection || selectedScenario.customerPrompt)}
                  >
                    <span>Enviar para o chat</span>
                    <ArrowRight className="w-3 h-3" />
                  </Button>
                </div>
              )}
            </div>

            {isTesting ? (
              <div className="py-8 flex flex-col items-center justify-center text-gray-500 gap-2">
                <Sparkles className="w-6 h-6 text-indigo-600 animate-spin" />
                <span className="text-xs text-gray-600 font-medium">
                  Gerando resposta consultiva com quebra de objeção...
                </span>
              </div>
            ) : testError ? (
              <div role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {testError}
              </div>
            ) : testResult ? (
              <div className="space-y-3">
                {testResult.meta?.isFallback && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      <strong>Contingência local:</strong> a IA Gemini não respondeu ({testResult.meta.fallbackReason || 'indisponível'}); resposta gerada por regra local.
                    </span>
                  </div>
                )}
                <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 text-sm text-gray-900 leading-relaxed whitespace-pre-wrap font-sans">
                  {testResult.reply}
                </div>

                {testResult.analysis && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                    <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-200">
                      <span className="text-gray-500 block text-[10px]">Intenção:</span>
                      <span className="font-semibold text-gray-900">
                        {testResult.analysis.intent}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-200">
                      <span className="text-gray-500 block text-[10px]">Temperatura do lead:</span>
                      <span className="font-semibold text-emerald-700">
                        {testResult.analysis.leadScore}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 col-span-2 sm:col-span-1">
                      <span className="text-gray-500 block text-[10px]">Próximo passo:</span>
                      <span className="font-semibold text-indigo-700 truncate block">
                        {testResult.analysis.nextStep || 'Conduzir fechamento'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <EmptyState
                icon="none"
                title="Nenhuma simulação ainda"
                description='Escolha um cenário ou clique em "Executar simulação" para ver a quebra de objeção ao vivo.'
                className="!py-8"
              />
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

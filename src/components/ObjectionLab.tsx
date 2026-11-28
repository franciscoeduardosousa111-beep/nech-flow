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
import { motion } from 'motion/react';
import { AIMetaInfo, BusinessConfig, ObjectionTestScenario } from '../types';
import { OBJECTION_SCENARIOS } from '../data/presets';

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
      {/* Header Info */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
        <div className="flex items-center gap-3 border-b border-gray-200 pb-3 mb-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 text-lg">Laboratório de Quebra de Objeções (Regra 7 do Prompt)</h3>
            <p className="text-xs text-gray-500">
              Teste como o Assistente Comercial contorna as maiores travas de vendas aplicando a metodologia consultiva.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200">
            <div className="text-emerald-700 font-bold mb-1 flex items-center gap-1.5">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> 1. Sem Discussão
            </div>
            <p className="text-gray-600">
              Nunca contra-ataca o cliente. Valida a preocupação com empatia imediata.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200">
            <div className="text-amber-700 font-bold mb-1 flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-amber-600" /> 2. Descoberta da Raiz
            </div>
            <p className="text-gray-600">
              Faz perguntas cirúrgicas para entender se é preço total, falta de valor ou prioridade.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200">
            <div className="text-indigo-700 font-bold mb-1 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-indigo-600" /> 3. Condução Segura
            </div>
            <p className="text-gray-600">
              Apresenta diferenciais reais, garantias oficiais e direciona para o próximo passo.
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Sandbox Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Scenarios Picker (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-3">
          <h4 className="font-bold text-gray-900 text-sm mb-2 flex items-center justify-between">
            <span>Cenários de Objeções Prontos</span>
            <span className="text-[11px] text-gray-500 font-normal">Selecione para testar</span>
          </h4>

          <div className="space-y-2">
            {OBJECTION_SCENARIOS.map((scenario) => {
              const isSelected = selectedScenario.id === scenario.id;
              return (
                <div
                  key={scenario.id}
                  onClick={() => {
                    setSelectedScenario(scenario);
                    handleRunTest(scenario);
                  }}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-amber-50 border-amber-300 text-gray-900 shadow-xs'
                      : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-xs text-amber-800">{scenario.title}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-white text-gray-600 border border-gray-200">
                      {scenario.category}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 italic">"{scenario.customerPrompt}"</p>
                </div>
              );
            })}
          </div>

          {/* Custom Objection Input */}
          <div className="pt-3 border-t border-gray-200 space-y-2">
            <label className="text-xs font-semibold text-gray-700 block">
              Ou digite uma objeção personalizada do seu cliente:
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={customObjection}
                onChange={(e) => setCustomObjection(e.target.value)}
                placeholder="Ex: Não confio em comprar online, já tive problemas..."
                className="flex-1 bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-600"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRunTest(undefined, customObjection);
                }}
              />
              <button
                onClick={() => handleRunTest(undefined, customObjection)}
                disabled={isTesting || !customObjection.trim()}
                className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg text-xs flex items-center gap-1 transition-colors disabled:opacity-50 shadow-sm"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
              </button>
            </div>
          </div>
        </div>

        {/* Test Output & Tactic Analysis (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Card: Active Scenario Details */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-indigo-600 font-bold">
                  Metodologia & Tática Esperada
                </span>
                <h4 className="font-bold text-gray-900 text-base mt-0.5">{selectedScenario.title}</h4>
              </div>
              <button
                onClick={() => handleRunTest()}
                disabled={isTesting}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
              >
                {isTesting ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5 animate-spin" /> Testando...
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" /> Executar Simulação
                  </>
                )}
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 space-y-2.5 text-xs">
              <div className="flex items-start gap-2">
                <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-gray-900">Regra do Prompt Mestre:</span>
                  <p className="text-gray-600 mt-0.5">{selectedScenario.contextHint}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-200 flex items-start gap-2">
                <MessageSquareQuote className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-gray-900">Abordagem Aplicada:</span>
                  <p className="text-gray-700 mt-0.5">{selectedScenario.expectedTactic}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Card: Live Output from Gemini Model */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-gray-200 pb-2">
              <span className="text-xs font-bold text-gray-700 flex items-center gap-2">
                <Bot className="w-4 h-4 text-indigo-600" />
                <span>Resposta do Robô para "{businessConfig.nomeEmpresa}"</span>
              </span>
              {testResult && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={copyResult}
                    className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs flex items-center gap-1 border border-gray-300 transition-colors"
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? 'Copiado' : 'Copiar'}</span>
                  </button>
                  <button
                    onClick={() => onSendToChat(customObjection || selectedScenario.customerPrompt)}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1 transition-colors shadow-sm"
                  >
                    <span>Enviar para o Chat</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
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
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {testError}
              </div>
            ) : testResult ? (
              <div className="space-y-3">
                {testResult.meta?.isFallback && (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      <strong>Contingência Local:</strong> A IA Gemini não respondeu ({testResult.meta.fallbackReason || 'indisponível'}); resposta gerada por regra local.
                    </span>
                  </div>
                )}
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-900 leading-relaxed whitespace-pre-wrap font-sans">
                  {testResult.reply}
                </div>

                {testResult.analysis && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                    <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-200">
                      <span className="text-gray-500 block text-[10px]">Intenção:</span>
                      <span className="font-semibold text-gray-900">
                        {testResult.analysis.intent}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-200">
                      <span className="text-gray-500 block text-[10px]">Score do Lead:</span>
                      <span className="font-semibold text-emerald-700">
                        {testResult.analysis.leadScore}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-200 col-span-2 sm:col-span-1">
                      <span className="text-gray-500 block text-[10px]">Próximo Passo:</span>
                      <span className="font-semibold text-indigo-700 truncate block">
                        {testResult.analysis.nextStep || 'Conduzir fechamento'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-gray-400">
                Clique em "Executar Simulação" acima para ver a quebra de objeção ao vivo.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

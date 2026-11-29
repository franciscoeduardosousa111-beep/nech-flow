import React, { useState } from 'react';
import {
  FileCode,
  Copy,
  Check,
  Download,
  Share2,
  Terminal,
  Code2,
  Sparkles,
  Layers,
  Webhook,
  BellRing
} from 'lucide-react';
import { BusinessConfig } from '../types';
import { buildSystemPrompt } from '../utils/promptGenerator';
import { WebhookConfigPanel } from './WebhookConfigPanel';
import { getStoredWebhookConfig } from '../utils/webhookSender';

interface PromptInspectorProps {
  businessConfig: BusinessConfig;
  authAccessToken?: string | null;
  activeCompanyId?: string | null;
  isAdminRole?: boolean;
}

export function PromptInspector({
  businessConfig,
  authAccessToken,
  activeCompanyId,
  isAdminRole = true,
}: PromptInspectorProps) {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'prompt' | 'webhook' | 'integracao' | 'json'>('prompt');
  const webhookConfig = getStoredWebhookConfig();

  const fullPrompt = buildSystemPrompt(businessConfig);

  const copyPrompt = () => {
    navigator.clipboard.writeText(fullPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadPromptTxt = () => {
    const blob = new Blob([fullPrompt], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `PROMPT_MESTRE_${businessConfig.nomeEmpresa.toUpperCase().replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-4 mb-4">
          <div>
            <h3 className="font-display font-bold text-gray-900 text-lg flex items-center gap-2">
              <FileCode className="w-5 h-5 text-indigo-600" />
              <span>Prompt do atendente e integrações</span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Copie o prompt do atendente, configure o webhook de leads fechados ou ligue tudo ao Typebot e ao n8n.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={downloadPromptTxt}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold flex items-center gap-2 border border-gray-200 transition-colors"
            >
              <Download className="w-4 h-4" /> Baixar .txt
            </button>
            <button
              onClick={copyPrompt}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" /> Copiado!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" /> Copiar prompt
                </>
              )}
            </button>
          </div>
        </div>

        {/* Sub-tabs (em pílula, subordinadas às abas do Atendente IA) */}
        <div className="flex flex-wrap gap-1 rounded-2xl bg-gray-100 p-1 w-fit max-w-full">
          {([
            { id: 'prompt', label: 'Prompt completo' },
            { id: 'webhook', label: 'Webhook de leads' },
            { id: 'integracao', label: 'Integração (WhatsApp, Typebot, n8n)' },
            { id: 'json', label: 'Dados da empresa (JSON)' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === tab.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              {tab.id === 'webhook' && <Webhook className="w-3.5 h-3.5" />}
              <span>{tab.label}</span>
              {tab.id === 'webhook' && (
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                    webhookConfig.enabled && webhookConfig.url
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {webhookConfig.enabled && webhookConfig.url ? 'ATIVO' : 'CONFIGURAR'}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab: Webhook Configuration Panel */}
      {activeTab === 'webhook' && (
        <WebhookConfigPanel
          businessConfig={businessConfig}
          authAccessToken={authAccessToken}
          activeCompanyId={activeCompanyId}
          isAdminRole={isAdminRole}
        />
      )}

      {/* Tab: Prompt Code Viewer */}
      {activeTab === 'prompt' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800 pb-2 mb-3 font-mono">
            <span>system_instruction.txt • {fullPrompt.length} caracteres</span>
            <span>UTF-8 • Formato JSON Habilitado</span>
          </div>

          <pre className="font-mono text-xs text-emerald-400 whitespace-pre-wrap leading-relaxed max-h-[580px] overflow-y-auto pr-2 selection:bg-indigo-500/30">
            {fullPrompt}
          </pre>
        </div>
      )}

      {/* Tab: Integration Guide */}
      {activeTab === 'integracao' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-3">
            <h4 className="font-display font-bold text-gray-900 text-sm flex items-center gap-2">
              <Webhook className="w-4 h-4 text-indigo-600" />
              <span>1. Integração no WhatsApp Oficial ou Evolution API</span>
            </h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              Cole o <strong>prompt do atendente</strong> como o <em>System Instruction</em> do seu fluxo de IA no Typebot, Dify, n8n, Make ou Chatwoot.
            </p>
            <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200 text-xs text-gray-700 space-y-1">
              <div>• <strong>Modelo no servidor:</strong> Gemini 4 Hydrogen (contingência: Gemini 3.1 Flash-Lite)</div>
              <div>• <strong>Response Format:</strong> JSON Object (para capturar intenção e leads automaticamente)</div>
              <div>• <strong>Segurança (Fase 1):</strong> Restrito ao ambiente de testes via <code>businessId</code> resolvido no servidor</div>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-3">
            <h4 className="font-display font-bold text-gray-900 text-sm flex items-center gap-2">
              <Code2 className="w-4 h-4 text-indigo-600" />
              <span>2. Chamada de API REST (Ambiente de Testes)</span>
            </h4>
            <pre className="p-3 bg-slate-900 rounded-2xl border border-slate-800 text-[11px] font-mono text-indigo-300 overflow-x-auto">
{`curl -X POST https://seu-app.run.app/api/chat \\
  -H "Content-Type: application/json" \\
  -d '{
    "businessId": "${businessConfig.id}",
    "messages": [
      { "role": "user", "content": "Quanto custa?" }
    ]
  }'`}
            </pre>
          </div>
        </div>
      )}

      {/* Tab: JSON Schema */}
      {activeTab === 'json' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm">
          <pre className="font-mono text-xs text-amber-300 whitespace-pre-wrap max-h-[500px] overflow-y-auto">
            {JSON.stringify(businessConfig, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}


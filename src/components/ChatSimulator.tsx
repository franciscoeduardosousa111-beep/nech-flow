import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Send,
  Sparkles,
  Bot,
  User,
  PhoneCall,
  Flame,
  Snowflake,
  Sun,
  Rocket,
  ShieldAlert,
  CheckCircle2,
  HelpCircle,
  TrendingUp,
  RefreshCw,
  Copy,
  Check,
  Zap,
  ArrowRight,
  UserCheck,
  DollarSign,
  Clock,
  Volume2,
  MessageSquareQuote,
  Layers,
  ChevronRight,
  MessageCircle,
  SlidersHorizontal,
  AlertTriangle
} from 'lucide-react';
import { motion } from 'motion/react';
import { AIMetaInfo, BusinessConfig, ChatMessage, InternalAnalysis, LeadItem, LeadTemperature, CustomerIntent } from '../types';
import { getNicheIcon } from './NicheIcon';
import { createPortal } from 'react-dom';
import { Button } from './ui/custom/Button';
import { Card } from './ui/custom/Card';
import { Input } from './ui/custom/Input';
import { Modal } from './ui/custom/Modal';

interface ChatSimulatorProps {
  businessConfig: BusinessConfig;
  onSaveLead: (lead: LeadItem) => void;
  onSelectObjectionTest?: (promptText: string) => void;
  authAccessToken?: string | null;
  activeCompanyId?: string | null;
  isReadOnlyRole?: boolean;
}

export function ChatSimulator({
  businessConfig,
  onSaveLead,
  authAccessToken,
  activeCompanyId,
  isReadOnlyRole = false,
}: ChatSimulatorProps) {
  const getInitialWelcomeMessage = (config: BusinessConfig): ChatMessage => ({
    id: `welcome-${config.id}-${Date.now()}`,
    role: 'assistant',
    content: `Olá! Seja muito bem-vindo(a) à **${config.nomeEmpresa}**! 😊\n\nVocê já conhece nossas opções ou gostaria de tirar alguma dúvida específica?`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    analysis: {
      intent: 'CURIOSIDADE',
      leadScore: 'FRIO',
      customerNeeds: 'Boas-vindas e acolhimento inicial',
      objectionDetected: null,
      objectionStrategy: null,
      recommendedProduct: null,
      nextStep: 'Identificar se o cliente já conhece ou quer tirar dúvidas',
      isWarmSignal: false,
      requiresHumanHandover: false,
      suggestedQuickReplies: ['Quero conhecer as opções', 'Quero tirar uma dúvida'],
      extractedLeadData: {},
    },
  });

  const [messages, setMessages] = useState<ChatMessage[]>([getInitialWelcomeMessage(businessConfig)]);

  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [activeAnalysis, setActiveAnalysis] = useState<InternalAnalysis | null>(messages[0]?.analysis || null);
  const [showHandoverModal, setShowHandoverModal] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showAdvancedTests, setShowAdvancedTests] = useState(false);
  const [activeAiMeta, setActiveAiMeta] = useState<AIMetaInfo | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [crmSavedNotice, setCrmSavedNotice] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // When business changes, restart conversation with new business welcome
  useEffect(() => {
    const welcome = getInitialWelcomeMessage(businessConfig);
    setMessages([welcome]);
    setActiveAnalysis(welcome.analysis || null);
    setActiveAiMeta(null);
    setErrorBanner(null);
  }, [businessConfig.id]);

  const formatFallbackReason = (reason?: string | null) => {
    switch (reason) {
      case 'API_KEY_MISSING':
        return 'Chave da API Gemini não configurada no servidor';
      case 'MODEL_UNAVAILABLE':
        return 'Modelo Gemini indisponível no momento';
      case 'TIMEOUT':
        return 'Tempo limite de resposta da IA excedido';
      case 'RATE_LIMITED':
        return 'Limite de requisições da API Gemini atingido';
      default:
        return 'Serviço Gemini temporariamente indisponível';
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isLoading) return;

    if (text.length > 2000) {
      setErrorBanner('A mensagem excede o limite de 2.000 caracteres.');
      return;
    }

    setErrorBanner(null);

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInputText('');
    setIsLoading(true);

    const payloadMessages = newMessages.slice(-30).map((m) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.content.slice(0, 2000),
    }));

    const isAuthenticatedWorkspace = Boolean(authAccessToken && activeCompanyId);

    const callChatApi = async (targetBusinessId: string) => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (isAuthenticatedWorkspace && authAccessToken) {
        headers['Authorization'] = `Bearer ${authAccessToken}`;
      }

      return fetch('/api/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify(
          isAuthenticatedWorkspace
            ? { companyId: activeCompanyId, messages: payloadMessages }
            : { businessId: targetBusinessId, messages: payloadMessages }
        ),
      });
    };

    try {
      let response = await callChatApi(businessConfig.id);

      // If sandbox config isn't in server memory (e.g. after server restart), sync it once
      if (!isAuthenticatedWorkspace && response.status === 404) {
        const errBody = await response.json().catch(() => ({}));
        if (errBody?.code === 'CONFIG_NOT_FOUND') {
          const syncRes = await fetch('/api/test-configs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ config: businessConfig }),
          });
          if (syncRes.ok) {
            const syncData = await syncRes.json();
            response = await callChatApi(syncData.config.id);
          } else {
            throw new Error(errBody?.error || 'Configuração não encontrada no servidor.');
          }
        }
      }

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.error || `Erro HTTP ${response.status} ao processar mensagem.`);
      }

      const meta: AIMetaInfo | undefined = data.meta;
      setActiveAiMeta(meta || null);

      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.reply || 'Como posso te ajudar a seguir?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        analysis: data.analysis,
        isHandoverTriggered: data.analysis?.requiresHumanHandover,
        meta,
      };

      setMessages((prev) => [...prev, assistantMessage]);
      if (data.analysis) {
        setActiveAnalysis(data.analysis);

        // Auto check if lead has substantial data and update/create lead
        if (!isReadOnlyRole && (data.analysis.extractedLeadData?.name || data.analysis.leadScore === 'QUENTE' || data.analysis.leadScore === 'PRONTO')) {
          const lead: LeadItem = {
            id: `lead-${Date.now()}`,
            nome: data.analysis.extractedLeadData?.name || 'Cliente em Atendimento',
            telefone: data.analysis.extractedLeadData?.phone || '',
            email: data.analysis.extractedLeadData?.email || '',
            produtoInteresse: data.analysis.extractedLeadData?.productInterest || data.analysis.recommendedProduct || businessConfig.nicho,
            temperatura: data.analysis.leadScore,
            intencao: data.analysis.intent,
            necessidade: data.analysis.customerNeeds,
            orcamento: data.analysis.extractedLeadData?.budget || '',
            urgencia: data.analysis.extractedLeadData?.urgency || '',
            status: data.analysis.requiresHumanHandover ? 'encaminhado_humano' : data.analysis.leadScore === 'PRONTO' ? 'ganho_fechado' : 'em_atendimento',
            dataCriacao: new Date().toLocaleDateString('pt-BR'),
            ultimaMensagem: text,
            mensagensTotal: newMessages.length + 1,
          };
          onSaveLead(lead);
        }

        if (data.analysis.requiresHumanHandover) {
          setShowHandoverModal(true);
        }
      }
    } catch (err: any) {
      console.error(err);
      setErrorBanner(err?.message || 'Falha na comunicação com o servidor. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetChat = () => {
    const welcome = getInitialWelcomeMessage(businessConfig);
    setMessages([welcome]);
    setActiveAnalysis(welcome.analysis || null);
    setShowHandoverModal(false);
  };

  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[*#_`]/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'pt-BR';
    utterance.rate = 1.05;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const copyMessage = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  // Compute 2 to 3 dynamic contextual quick replies for the current conversation state
  const contextualQuickReplies = useMemo(() => {
    const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');
    if (
      lastAssistantMsg?.analysis?.suggestedQuickReplies &&
      Array.isArray(lastAssistantMsg.analysis.suggestedQuickReplies) &&
      lastAssistantMsg.analysis.suggestedQuickReplies.length > 0
    ) {
      return lastAssistantMsg.analysis.suggestedQuickReplies.slice(0, 3);
    }

    const intent = activeAnalysis?.intent || 'CURIOSIDADE';
    const isObjection = !!activeAnalysis?.objectionDetected;

    if (activeAnalysis?.requiresHumanHandover) {
      return ['Abrir WhatsApp agora', 'Prefiro tirar outra dúvida'];
    }

    if (intent === 'PRONTO PARA COMPRAR' || activeAnalysis?.leadScore === 'PRONTO') {
      return ['Confirmar dados para agendar', 'Ver formas de pagamento'];
    }

    if (isObjection || intent === 'COMPARAÇÃO') {
      return ['Ficou um pouco acima do esperado', 'Quais as opções de parcelamento?'];
    }

    if (intent === 'INTENÇÃO DE COMPRA') {
      return ['Sim, como funciona?', 'Quais são as garantias?'];
    }

    if (intent === 'INTERESSE') {
      return ['Quanto custa o serviço?', 'Quais os prazos disponíveis?'];
    }

    return ['Quero conhecer as opções', 'Quero tirar uma dúvida'];
  }, [messages, activeAnalysis]);

  const commonObjectionTests = [
    { label: '🤔 Está caro', prompt: 'Achei o valor um pouco puxado para o meu orçamento.' },
    { label: '⏳ Vou pensar', prompt: 'Gostei bastante, mas vou dar uma pensada e te chamo depois.' },
    { label: '👥 Falar com sócio/cônjuge', prompt: 'Preciso conversar antes de decidir.' },
    { label: '👤 Atendente humano', prompt: 'Gostaria de falar com uma pessoa de verdade.' },
    { label: '🔥 Quero fechar agora', prompt: 'Gostei muito! Quero fazer, como posso pagar?' },
  ];

  const getTemperatureBadge = (temp?: LeadTemperature) => {
    switch (temp) {
      case 'PRONTO':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <Rocket className="w-3.5 h-3.5 text-emerald-600" /> Pronto para Comprar 🚀
          </span>
        );
      case 'QUENTE':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-orange-50 text-orange-800 border border-orange-200">
            <Flame className="w-3.5 h-3.5 text-orange-600" /> Lead Quente 🔥
          </span>
        );
      case 'MORNO':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
            <Sun className="w-3.5 h-3.5 text-amber-600" /> Lead Morno 🌤️
          </span>
        );
      case 'FRIO':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-sky-50 text-sky-800 border border-sky-200">
            <Snowflake className="w-3.5 h-3.5 text-sky-600" /> Lead Frio ❄️
          </span>
        );
    }
  };

  const getIntentColor = (intent?: CustomerIntent) => {
    switch (intent) {
      case 'PRONTO PARA COMPRAR':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'INTENÇÃO DE COMPRA':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'INTERESSE':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'COMPARAÇÃO':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'INFORMAÇÃO':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'PÓS-VENDA':
        return 'bg-slate-100 text-slate-700 border-slate-300';
      case 'CURIOSIDADE':
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const currentStepNumber = useMemo(() => {
    if (activeAnalysis?.requiresHumanHandover || activeAnalysis?.intent === 'PRONTO PARA COMPRAR') return 10;
    if (activeAnalysis?.objectionDetected) return 9;
    if (activeAnalysis?.intent === 'INTENÇÃO DE COMPRA') return 7;
    if (activeAnalysis?.intent === 'INTERESSE') return 6;
    if (activeAnalysis?.intent === 'INFORMAÇÃO') return 3;
    if (messages.length > 2) return 2;
    return 1;
  }, [activeAnalysis, messages.length]);

  const funnelSteps = [
    { num: 1, name: 'Receber' },
    { num: 2, name: 'Entender' },
    { num: 3, name: 'Perguntar' },
    { num: 4, name: 'Ouvir' },
    { num: 5, name: 'Identificar' },
    { num: 6, name: 'Recomendar' },
    { num: 7, name: 'Explicar' },
    { num: 8, name: 'Dúvidas' },
    { num: 9, name: 'Objeções' },
    { num: 10, name: 'Fechar' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* ESQUERDA: conversa de teste (7 colunas) */}
      <Card className="lg:col-span-7 flex flex-col !p-0 overflow-hidden">
        {/* Cabeçalho da conversa */}
        <div className="bg-white border-b border-gray-200 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-sm">
                {getNicheIcon(businessConfig.icone, 'w-5 h-5')}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-gray-900 text-base leading-tight font-display">
                  {businessConfig.nomeEmpresa}
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider font-semibold">
                  Teste ao vivo
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1.5">
                <span>{businessConfig.nicho}</span> • <span className="text-gray-700 font-medium">{businessConfig.whatsapp}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeAiMeta?.isFallback && (
              <span
                title={formatFallbackReason(activeAiMeta.fallbackReason)}
                className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300 text-[10px] font-bold flex items-center gap-1"
              >
                <AlertTriangle className="w-3 h-3 text-amber-600" />
                Contingência Local
              </span>
            )}
            <Button size="sm" onClick={handleResetChat} title="Reiniciar conversa">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reiniciar conversa</span>
            </Button>
          </div>
        </div>

        {/* Avisos: contingência e erro */}
        {activeAiMeta?.isFallback && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Modo de contingência ativo:</strong> a resposta abaixo foi gerada por regras locais simples e não pela IA Gemini ({formatFallbackReason(activeAiMeta.fallbackReason)}).
            </span>
          </div>
        )}
        {errorBanner && (
          <div role="alert" className="bg-rose-50 border-b border-rose-200 px-4 py-2 text-xs text-rose-800 flex items-center justify-between gap-2">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              aria-label="Fechar aviso"
              className="font-bold text-rose-700 hover:text-rose-900"
            >
              ✕
            </button>
          </div>
        )}

        {/* Mensagens */}
        <div className="h-[480px] sm:h-[520px] overflow-y-auto p-4 sm:p-6 space-y-4 bg-gray-50">
          {messages.map((msg, idx) => (
            <motion.div
              key={msg.id || idx}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className={`flex flex-col ${msg.role === 'user' ? 'items-start mr-auto max-w-[85%]' : 'items-end ml-auto max-w-[85%]'}`}
            >
              {/* Selo de quem falou */}
              <div className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-1 px-1">
                {msg.role === 'user' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-gray-200 px-2 py-0.5 font-semibold text-gray-700">
                    <User className="w-3 h-3" />
                    <span>Cliente</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-700">
                    <Bot className="w-3 h-3 text-indigo-600" />
                    <span>Atendente IA {msg.meta?.isFallback ? '(Contingência)' : ''}</span>
                  </span>
                )}
                <span>·</span>
                <span className="tabular-nums">{msg.timestamp}</span>
              </div>

              <div
                className={`px-4 py-3 rounded-2xl text-sm leading-relaxed border ${
                  msg.role === 'user'
                    ? 'bg-white text-gray-900 border-gray-200 rounded-tl-md'
                    : 'bg-indigo-600 text-white border-indigo-600 rounded-tr-md'
                }`}
              >
                <div className="whitespace-pre-wrap font-sans">
                  {msg.content}
                </div>

                {msg.role === 'assistant' && (
                  <div className="mt-2.5 pt-2 border-t border-white/20 flex flex-wrap items-center justify-between gap-2 text-[11px] text-indigo-100">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => copyMessage(msg.content, idx)}
                        className="hover:text-white flex items-center gap-1 transition-colors font-medium"
                      >
                        {copiedIndex === idx ? (
                          <>
                            <Check className="w-3 h-3" /> Copiado!
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copiar
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => speakText(msg.content)}
                        className={`hover:text-white flex items-center gap-1 transition-colors font-medium ${
                          isSpeaking ? 'text-white font-semibold' : ''
                        }`}
                        title="Ouvir resposta em áudio"
                      >
                        <Volume2 className="w-3 h-3" /> Ouvir
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {msg.meta?.isFallback && (
                        <span className="text-[10px] text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-amber-600" /> Resposta local (IA indisponível)
                        </span>
                      )}
                      {msg.analysis?.objectionDetected && (
                        <span className="text-[10px] text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3 text-amber-600" /> Objeção contornada
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          ))}

          {isLoading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center justify-end gap-2 text-gray-500"
            >
              <div className="w-7 h-7 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                <Bot className="w-3.5 h-3.5 animate-spin" />
              </div>
              <div className="bg-white border border-gray-200 rounded-2xl rounded-tr-md px-3.5 py-2 text-xs text-indigo-700 font-medium flex items-center gap-2 shadow-sm">
                <span className="inline-block w-2 h-2 rounded-full bg-indigo-600 animate-ping" />
                O atendente está analisando a mensagem e preparando a resposta...
              </div>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Sugestões para esta etapa */}
        <div className="px-4 py-3 bg-gray-50 border-t border-gray-200">
          <div className="flex items-center justify-between mb-1.5 px-0.5">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1">
              <MessageCircle className="w-3 h-3 text-indigo-600" />
              Sugestões para esta etapa
            </span>
            <button
              type="button"
              onClick={() => setShowAdvancedTests(!showAdvancedTests)}
              className="text-[10px] text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3" />
              {showAdvancedTests ? 'Ocultar Objeções' : 'Testar Objeções'}
            </button>
          </div>

          <div className="flex gap-2 flex-wrap items-center">
            {contextualQuickReplies.map((reply, i) => (
              <button
                type="button"
                key={i}
                onClick={() => handleSendMessage(reply)}
                disabled={isLoading}
                className="px-3 py-1.5 rounded-xl text-xs bg-white hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-300 text-gray-700 border border-gray-300 transition-all font-medium disabled:opacity-50 shadow-2xs flex items-center gap-1.5 active:scale-95 cursor-pointer"
              >
                <span>{reply}</span>
                <ArrowRight className="w-3 h-3 text-gray-400" />
              </button>
            ))}
          </div>

          {showAdvancedTests && (
            <div className="mt-2 pt-2 border-t border-gray-200/80 flex gap-1.5 overflow-x-auto no-scrollbar">
              {commonObjectionTests.map((t, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => handleSendMessage(t.prompt)}
                  disabled={isLoading}
                  className="whitespace-nowrap px-3 py-1.5 rounded-xl text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Caixa de envio */}
        <div className="p-4 bg-white border-t border-gray-200">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <div className="flex-1">
              <Input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                maxLength={2000}
                placeholder="Digite sua dúvida, objeção ou mensagem como cliente..."
                disabled={isLoading}
                aria-label="Mensagem do cliente"
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              disabled={isLoading || !inputText.trim()}
              className="!min-h-[40px]"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Enviar</span>
            </Button>
          </form>
        </div>
      </Card>

      {/* DIREITA: painel de inteligência de venda (5 colunas) */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        {/* Fluxo natural (10 etapas) */}
        <Card className="!p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
            <div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Como a conversa avança</span>
              <h4 className="font-bold text-gray-900 text-sm flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-indigo-600" /> Fluxo Natural (10 Etapas)
              </h4>
            </div>
            <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
              Etapa {currentStepNumber} de 10
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 text-[10px]">
            {funnelSteps.map((step) => {
              const isActive = step.num === currentStepNumber;
              const isPast = step.num < currentStepNumber;
              return (
                <div
                  key={step.num}
                  className={`p-1.5 rounded-lg text-center transition-all border ${
                    isActive
                      ? 'bg-indigo-600 text-white font-bold border-indigo-700 shadow-2xs scale-105'
                      : isPast
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-medium'
                      : 'bg-gray-50 text-gray-400 border-gray-200'
                  }`}
                >
                  <span className="block text-[9px] opacity-75">{step.num}</span>
                  <span className="block truncate">{step.name}</span>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Cockpit comercial */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-gray-200 pb-3">
            <div>
              <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Inteligência de Venda</h4>
              <h3 className="font-bold text-gray-900 text-base">Cockpit Comercial</h3>
            </div>
            {getTemperatureBadge(activeAnalysis?.leadScore)}
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1.5">
                Intenção do cliente
              </span>
              <div className="p-3 bg-white border border-gray-200 rounded-xl">
                <span className={`inline-flex px-2.5 py-1 rounded-full border font-semibold text-xs ${getIntentColor(activeAnalysis?.intent)}`}>
                  🎯 {activeAnalysis?.intent || 'CURIOSIDADE'}
                </span>
              </div>
            </div>

            <div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1.5">
                Necessidade detectada
              </span>
              <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-800">
                <p className="text-xs leading-relaxed">
                  {activeAnalysis?.customerNeeds || 'Aguardando o cliente expressar sua principal dúvida ou interesse...'}
                </p>
              </div>
            </div>

            <div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1.5">
                Objeção e tática aplicada
              </span>
              <div className="p-3 bg-white border border-gray-200 rounded-xl">
                {activeAnalysis?.objectionDetected ? (
                  <div className="space-y-1.5">
                    <div className="text-amber-800 font-semibold flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                      <span>Objeção: "{activeAnalysis.objectionDetected}"</span>
                    </div>
                    <div className="text-gray-600 text-xs pl-5">
                      <span className="font-semibold text-indigo-700">Tática:</span>{' '}
                      {activeAnalysis.objectionStrategy || 'Condução consultiva empática'}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <CheckCircle2 className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-gray-800">Nenhuma objeção ativa</p>
                      <p className="text-[11px] text-gray-500">A conversa segue em fluxo natural.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl">
                <span className="text-gray-400 text-[10px] uppercase font-bold block mb-0.5">Solução Recomendada:</span>
                <span className="text-indigo-700 font-semibold text-xs block truncate">
                  {activeAnalysis?.recommendedProduct || businessConfig.nicho}
                </span>
              </div>
              <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl">
                <span className="text-gray-400 text-[10px] uppercase font-bold block mb-0.5">Próximo passo:</span>
                <span className="text-gray-800 font-semibold text-xs block truncate">
                  {activeAnalysis?.nextStep || 'Esclarecer e guiar'}
                </span>
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-gray-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Dados do cliente
                </span>
                <span className="text-[10px] text-indigo-600 font-semibold">CRM Auto-Sync</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-gray-50 p-2 rounded-lg border border-gray-200">
                  <span className="text-gray-400 block text-[10px]">Nome:</span>
                  <span className="text-gray-900 font-medium">
                    {activeAnalysis?.extractedLeadData?.name || 'Não informado'}
                  </span>
                </div>
                <div className="bg-gray-50 p-2 rounded-lg border border-gray-200">
                  <span className="text-gray-400 block text-[10px]">Contato:</span>
                  <span className="text-gray-900 font-medium">
                    {activeAnalysis?.extractedLeadData?.phone || activeAnalysis?.extractedLeadData?.email || 'A coletar'}
                  </span>
                </div>
                <div className="bg-gray-50 p-2 rounded-lg border border-gray-200">
                  <span className="text-gray-400 block text-[10px]">Orçamento:</span>
                  <span className="text-gray-900 font-medium">
                    {activeAnalysis?.extractedLeadData?.budget || 'Em aberto'}
                  </span>
                </div>
                <div className="bg-gray-50 p-2 rounded-lg border border-gray-200">
                  <span className="text-gray-400 block text-[10px]">Urgência:</span>
                  <span className="text-gray-900 font-medium">
                    {activeAnalysis?.extractedLeadData?.urgency || 'Normal'}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-slate-900 p-4 rounded-2xl text-white shadow-sm">
              <div className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                <span>Estratégia Recomendada</span>
              </div>
              <p className="text-xs italic text-slate-200 leading-relaxed">
                "{activeAnalysis?.nextStep
                  ? `Foque no próximo passo consultivo: ${activeAnalysis.nextStep}. Valide a satisfação e conduza para o fechamento sem pressão.`
                  : `Entenda a real prioridade do cliente antes de enviar preços ou catálogo. Faça perguntas abertas e acolhedoras.`}"
              </p>
            </div>

            {activeAnalysis?.requiresHumanHandover && (
              <div className="p-3.5 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-orange-800 text-xs font-semibold">
                  <PhoneCall className="w-4 h-4 text-orange-600 animate-bounce" />
                  <span>Transferência para Humano Ativada!</span>
                </div>
                <Button size="sm" variant="primary" onClick={() => setShowHandoverModal(true)}>
                  Ver Resumo
                </Button>
              </div>
            )}
          </div>
        </Card>

        {/* Ações rápidas de fechamento */}
        <Card className="!p-5 flex flex-col gap-2">
          <div className="text-xs font-bold text-gray-600 flex items-center gap-1.5 mb-1 uppercase tracking-wider">
            <TrendingUp className="w-4 h-4 text-indigo-600" />
            <span>Ações Rápidas de Fechamento</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={`https://wa.me/55${businessConfig.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                `Olá! Gostaria de continuar o atendimento sobre ${businessConfig.nicho}`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2.5 min-h-[38px] rounded-[12px] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <PhoneCall className="w-3.5 h-3.5 text-emerald-600" /> Abrir WhatsApp
            </a>

            <Button
              onClick={() => {
                const lead: LeadItem = {
                  id: `lead-${Date.now()}`,
                  nome: activeAnalysis?.extractedLeadData?.name || 'Cliente Manual',
                  telefone: activeAnalysis?.extractedLeadData?.phone || businessConfig.whatsapp,
                  produtoInteresse: activeAnalysis?.recommendedProduct || businessConfig.nicho,
                  temperatura: activeAnalysis?.leadScore || 'MORNO',
                  intencao: activeAnalysis?.intent || 'INTERESSE',
                  necessidade: activeAnalysis?.customerNeeds || 'Interesse direto',
                  status: 'em_atendimento',
                  dataCriacao: new Date().toLocaleDateString('pt-BR'),
                  ultimaMensagem: messages[messages.length - 1]?.content || '',
                  mensagensTotal: messages.length,
                };
                onSaveLead(lead);
                setCrmSavedNotice(true);
                setTimeout(() => setCrmSavedNotice(false), 2500);
              }}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" /> {crmSavedNotice ? 'Salvo no CRM!' : 'Salvar no CRM'}
            </Button>
          </div>
        </Card>
      </div>

      {/* Janela: transferência para atendente humano (por portal, para ficar acima do menu e do topo) */}
      {createPortal(
        <Modal
          isOpen={showHandoverModal}
          onClose={() => setShowHandoverModal(false)}
          title="Transbordo para Atendente Humano"
          description="O cliente pediu, ou precisa de, uma pessoa"
        >
          <div className="space-y-3 text-xs text-gray-700">
            <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-1">
              <span className="text-gray-500 font-medium block">Responsável Humano Configurado:</span>
              <p className="text-indigo-700 font-semibold text-sm">{businessConfig.atendimentoHumano}</p>
            </div>

            <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-1">
              <span className="text-gray-500 font-medium block">Status da Negociação:</span>
              <div className="flex items-center gap-2">
                {getTemperatureBadge(activeAnalysis?.leadScore)}
                <span className="text-gray-700 font-medium">Intenção: {activeAnalysis?.intent}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-1">
              <span className="text-gray-500 font-medium block">Resumo do Pedido / Necessidade:</span>
              <p className="text-gray-800">{activeAnalysis?.customerNeeds || 'Atendimento humanizado solicitado pelo cliente.'}</p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-5">
            <Button onClick={() => setShowHandoverModal(false)}>Fechar Janela</Button>
            <a
              href={`https://wa.me/55${businessConfig.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                `Olá! Estou encaminhando o lead para atendimento humano: ${activeAnalysis?.customerNeeds || 'Interesse comercial'}`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[38px] px-4 py-[9px] rounded-[12px] bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            >
              <PhoneCall className="w-3.5 h-3.5" /> Abrir no WhatsApp
            </a>
          </div>
        </Modal>,
        document.body
      )}
    </div>
  );
}

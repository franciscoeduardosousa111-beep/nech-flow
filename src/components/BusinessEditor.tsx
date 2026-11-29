import React, { useState, useEffect } from 'react';
import {
  Building2,
  Sparkles,
  Save,
  RotateCcw,
  Download,
  Upload,
  Check,
  Zap,
  HelpCircle,
  PhoneCall,
  DollarSign,
  Clock,
  MapPin,
  ShieldCheck,
  Share2,
  MessageSquare,
  AlertTriangle
} from 'lucide-react';
import { BusinessConfig } from '../types';
import { NICHE_PRESETS } from '../data/presets';
import { getNicheIcon } from './NicheIcon';

interface BusinessEditorProps {
  currentConfig: BusinessConfig;
  onUpdateConfig: (config: BusinessConfig) => void;
  onSaveCompanyConfig?: (config: BusinessConfig) => Promise<BusinessConfig>;
  isConfigReadOnly?: boolean;
}

function convertCustomJsonToBusinessConfig(data: any): BusinessConfig {
  if (data.nomeEmpresa && (data.produtosServicos || data.precos)) {
    return {
      ...data,
      id: data.id || `custom_${Date.now()}`,
      icone: data.icone || 'Store'
    };
  }

  const empresa = data.empresa || {};
  const produtosList = Array.isArray(data.produtos) ? data.produtos : [];
  const motor = data.motorDeVendas || {};
  const qualificacao = data.qualificacao || {};
  const upsellList = Array.isArray(data.upsell) ? data.upsell : [];
  const regrasList = Array.isArray(data.regras) ? data.regras : [];

  const produtosServicosFormatted = produtosList.map((p: any) => {
    const ben = Array.isArray(p.beneficios) ? ` (Benefícios: ${p.beneficios.join(', ')})` : '';
    const arg = p.argumentoVenda ? ` - Destaque: ${p.argumentoVenda}` : '';
    const cta = p.cta ? ` | CTA: "${p.cta}"` : '';
    return `- ${p.nome || p.id}: ${p.descricao || ''}${ben}${arg}${cta}`;
  }).join('\n') || '- Produtos e serviços da empresa';

  const precosFormatted = produtosList.map((p: any) => {
    const precoStr = typeof p.preco === 'number' ? `R$ ${p.preco.toFixed(2).replace('.', ',')}` : (p.preco || 'Sob consulta');
    const un = p.unidade ? ` (${p.unidade})` : '';
    return `- ${p.nome || p.id}: ${precoStr}${un}`;
  }).join('\n') || '- Preços conforme tabela';

  const promocoesFormatted = upsellList.map((u: any) => {
    return `Sugestão de Upsell para ${u.produtoPrincipal}: ${u.sugestao}`;
  }).join('\n') || 'Consulte promoções e novidades diretamente no balcão.';

  const faqItems: string[] = [];
  if (motor.quandoClientePerguntarPreco?.exemplo) {
    faqItems.push(`P: Quanto custam os produtos?\nR: ${motor.quandoClientePerguntarPreco.exemplo}`);
  }
  if (motor.quandoClienteDemonstrarInteresse?.exemplo) {
    faqItems.push(`P: Como reservar ou pedir?\nR: ${motor.quandoClienteDemonstrarInteresse.exemplo}`);
  }
  if (motor.quandoClienteDisserEstaCaro?.exemplo) {
    faqItems.push(`P: E se o cliente achar o valor alto?\nR: ${motor.quandoClienteDisserEstaCaro.exemplo}`);
  }
  if (motor.quandoClienteDisserVouPensar?.exemplo) {
    faqItems.push(`P: E se o cliente disser que vai pensar?\nR: ${motor.quandoClienteDisserVouPensar.exemplo}`);
  }
  if (motor.quandoClienteQuiserComprar?.exemplo) {
    faqItems.push(`P: Como proceder quando o cliente quiser comprar?\nR: ${motor.quandoClienteQuiserComprar.exemplo}`);
  }
  if (qualificacao.perguntas && Array.isArray(qualificacao.perguntas)) {
    faqItems.push(`Perguntas de qualificação consultiva:\n${qualificacao.perguntas.map((q: string) => `• ${q}`).join('\n')}`);
  }

  const regrasGarantia = regrasList.length > 0
    ? `Diretrizes Oficiais e Regras de Atendimento:\n${regrasList.map((r: string) => `• ${r}`).join('\n')}`
    : 'Garantia de frescor e qualidade diária.';

  return {
    id: (empresa.nome ? empresa.nome.toLowerCase().replace(/[^a-z0-9]/g, '_') : 'empresa_custom') + '_' + Date.now(),
    nomeEmpresa: empresa.nome || 'Padaria Sabor da Casa',
    nicho: empresa.nicho || 'Padaria e Confeitaria',
    icone: (empresa.nicho && empresa.nicho.toLowerCase().includes('padaria')) ? 'Croissant' : 'Store',
    slogan: 'Pães artesanais quentinhos, macios e frescos para o seu café da manhã e lanche.',
    produtosServicos: produtosServicosFormatted,
    precos: precosFormatted,
    promocoes: promocoesFormatted,
    formasPagamento: 'PIX (chave direta), Cartão de Crédito/Débito, Dinheiro e Vales Alimentação/Refeição.',
    horarios: 'Segunda a Sábado das 06h às 20h | Domingos e Feriados das 06h30 às 13h',
    endereco: 'Rua das Flores, 350 - Centro (Retirada no balcão ou entrega rápida via delivery local).',
    prazos: 'Retirada imediata para itens em estoque ou reserva rápida para o mesmo dia em até 30 minutos.',
    politicaTroca: 'Garantia de frescor diário: se o produto não estiver 100% fresco e macio, trocamos imediatamente.',
    garantias: regrasGarantia,
    linkPagamento: 'https://padariasabordacasa.exemplo.com/reserva',
    linkSite: 'https://padariasabordacasa.exemplo.com',
    whatsapp: '(11) 98888-1234',
    instagram: '@padariasabordacasa',
    atendimentoHumano: motor.quandoNaoSouberResponder?.regra || 'Atendente no balcão via WhatsApp para dúvidas específicas e encomendas.',
    perguntasFrequentes: faqItems.join('\n\n') || 'P: Como faço para encomendar?\nR: Envie os itens e horários desejados pelo WhatsApp.',
    tomDeVoz: empresa.tomDeVoz || 'Acolhedor, simpático, simples e vendedor sem ser insistente.'
  };
}

export function BusinessEditor({
  currentConfig,
  onUpdateConfig,
  onSaveCompanyConfig,
  isConfigReadOnly = false,
}: BusinessEditorProps) {
  const [formData, setFormData] = useState<BusinessConfig>(currentConfig);
  const [aiPromptInput, setAiPromptInput] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [activeTab, setActiveTab] = useState<'geral' | 'produtos' | 'politicas' | 'canais'>('geral');
  const [showImportModal, setShowImportModal] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [editorNotice, setEditorNotice] = useState<{ type: 'warning' | 'error' | 'info'; text: string; source: 'save' | 'ai' } | null>(null);

  useEffect(() => {
    setFormData(currentConfig);
  }, [currentConfig]);

  const handleFieldChange = (field: keyof BusinessConfig, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const registerSandboxConfigOnServer = async (candidate: BusinessConfig): Promise<BusinessConfig> => {
    const isOfficialPresetId = NICHE_PRESETS.some((p) => p.id === candidate.id);
    const payloadConfig: BusinessConfig = isOfficialPresetId
      ? { ...candidate, id: `sandbox_${candidate.id}_${Date.now()}` }
      : candidate;

    const response = await fetch('/api/test-configs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config: payloadConfig }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || 'Falha ao validar configuração no servidor.');
    }
    return data.config as BusinessConfig;
  };

  const handleSave = async () => {
    setEditorNotice(null);
    if (isConfigReadOnly) {
      setEditorNotice({
        type: 'error',
        text: 'Seu perfil atual nesta empresa não possui permissão de edição da base de conhecimento.',
        source: 'save',
      });
      return;
    }
    try {
      const savedConfig = onSaveCompanyConfig
        ? await onSaveCompanyConfig(formData)
        : await registerSandboxConfigOnServer(formData);
      setFormData(savedConfig);
      onUpdateConfig(savedConfig);
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2000);
    } catch (err: any) {
      setEditorNotice({
        type: 'error',
        text: err?.message || 'Erro ao salvar configuração no servidor.',
        source: 'save',
      });
    }
  };

  const handleSelectPreset = (preset: BusinessConfig) => {
    if (isConfigReadOnly) return;
    setEditorNotice(null);
    setFormData(preset);
    onUpdateConfig(preset);
    if (onSaveCompanyConfig) {
      // Empresa real: escolher o modelo só preenche os campos; nada foi salvo ainda.
      setEditorNotice({
        type: 'info',
        text: 'Modelo carregado nos campos. Clique em Salvar para aplicar ao atendente.',
        source: 'save',
      });
      return;
    }
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  const handleAiGenerate = async () => {
    if (isConfigReadOnly || !aiPromptInput.trim() || isGeneratingAi) return;
    setIsGeneratingAi(true);
    setEditorNotice(null);

    try {
      const response = await fetch('/api/generate-business-preset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nicheDescription: aiPromptInput }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || 'Erro ao gerar nicho');

      const generatedConfig = data.config || data;
      setFormData(generatedConfig);
      onUpdateConfig(generatedConfig);
      setAiPromptInput('');
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2500);

      if (data.meta?.isFallback) {
        setEditorNotice({
          type: 'warning',
          text: 'A IA Gemini está indisponível no momento. Foi gerado um modelo básico de contingência local para você editar.',
          source: 'ai',
        });
      }
    } catch (err: any) {
      console.error(err);
      setEditorNotice({
        type: 'error',
        text: err?.message || 'Houve um erro ao gerar a configuração com IA. Tente novamente.',
        source: 'ai',
      });
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const exportJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(formData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `robo_vendas_${formData.nomeEmpresa.toLowerCase().replace(/\s+/g, '_')}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleApplyImportedJson = async () => {
    if (!importJsonText.trim()) return;
    try {
      setImportError(null);
      setEditorNotice(null);
      const parsed = JSON.parse(importJsonText);
      const converted = convertCustomJsonToBusinessConfig(parsed);
      const savedConfig = await registerSandboxConfigOnServer(converted);
      setFormData(savedConfig);
      onUpdateConfig(savedConfig);
      setShowImportModal(false);
      setImportJsonText('');
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2500);
    } catch (err: any) {
      setImportError('Erro ao importar JSON: ' + (err.message || 'Verifique a sintaxe.'));
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setImportJsonText(content);
      }
    };
    reader.readAsText(file);
  };

  const renderNotice = (source: 'save' | 'ai') => {
    if (!editorNotice || editorNotice.source !== source) return null;
    return (
      <div
        role={editorNotice.type === 'error' ? 'alert' : 'status'}
        className={`mt-3 p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
          editorNotice.type === 'warning'
            ? 'bg-amber-50 border-amber-200 text-amber-900'
            : editorNotice.type === 'info'
              ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}
      >
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{editorNotice.text}</span>
        </div>
        <button onClick={() => setEditorNotice(null)} aria-label="Fechar aviso" className="font-bold opacity-70 hover:opacity-100">
          ✕
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {isConfigReadOnly && (
        <div className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-700">
          Seu perfil só pode consultar a base de conhecimento. Para alterar, peça a um administrador da empresa.
        </div>
      )}

      {/* Top Bar: 1-Click Niche Presets */}
      <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200 pb-4 mb-4">
          <div>
            <h3 className="font-display font-bold text-gray-900 text-lg flex items-center gap-2">
              <Building2 className="w-5 h-5 text-indigo-600" />
              <span>Modelos prontos por nicho</span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Escolha um modelo pronto para o seu ramo ou use o gerador de IA para qualquer outro.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setImportError(null);
                setShowImportModal(true);
              }}
              disabled={isConfigReadOnly}
              className="disabled:cursor-not-allowed disabled:opacity-50 px-4 py-2.5 rounded-xl bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold flex items-center gap-2 border border-gray-200 transition-colors"
            >
              <Upload className="w-4 h-4" /> Importar JSON
            </button>
            <button
              onClick={exportJson}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold flex items-center gap-2 border border-gray-200 transition-colors"
            >
              <Download className="w-4 h-4" /> Exportar JSON
            </button>
            <button
              onClick={handleSave}
              disabled={isConfigReadOnly}
              className="disabled:cursor-not-allowed disabled:opacity-50 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
            >
              {savedFeedback ? (
                <>
                  <Check className="w-4 h-4" /> Salvo com sucesso!
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" /> Salvar base
                </>
              )}
            </button>
          </div>
        </div>

        {renderNotice('save')}

        {/* Niche Presets Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2">
          {NICHE_PRESETS.map((preset) => {
            const isSelected = formData.id === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => handleSelectPreset(preset)}
                disabled={isConfigReadOnly}
                className={`disabled:cursor-not-allowed disabled:opacity-60 p-3 rounded-2xl border flex flex-col items-center justify-center text-center gap-1.5 transition-all text-xs font-medium ${
                  isSelected
                    ? 'bg-indigo-50 border-indigo-500 text-indigo-700 shadow-xs font-bold'
                    : 'bg-gray-50 border-gray-200 text-gray-600 hover:text-gray-900 hover:border-indigo-200 hover:bg-indigo-50/50'
                }`}
              >
                <div className={`${isSelected ? 'text-indigo-600' : 'text-gray-500'}`}>
                  {getNicheIcon(preset.icone, 'w-5 h-5')}
                </div>
                <span className="truncate w-full text-[11px]">{preset.nicho.split('&')[0]}</span>
              </button>
            );
          })}
        </div>

        {/* AI Custom Niche Generator */}
        <div className="mt-5 pt-4 border-t border-gray-200">
          <label className="text-xs font-semibold text-gray-700 flex items-center gap-1.5 mb-2">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <span>Gerar a base de conhecimento de qualquer outro nicho com IA:</span>
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={aiPromptInput}
              disabled={isConfigReadOnly}
              onChange={(e) => setAiPromptInput(e.target.value)}
              placeholder="Ex: Pet Shop & Hotelzinho Canino 24h, Fotógrafo de Casamento, Energia Solar Residencial..."
              className="flex-1 bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-500"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAiGenerate();
              }}
            />
            <button
              onClick={handleAiGenerate}
              disabled={isConfigReadOnly || isGeneratingAi || !aiPromptInput.trim()}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 transition-all shrink-0"
            >
              {isGeneratingAi ? (
                <>
                  <Sparkles className="w-4 h-4 animate-spin" /> Gerando a base...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" /> Criar com IA
                </>
              )}
            </button>
          </div>

          {renderNotice('ai')}
        </div>
      </div>

      {/* Main Form Tabs */}
      <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm">
        {/* Navigation Sub-Tabs (em pílula, subordinadas às abas do Atendente IA) */}
        <div className="mb-6 overflow-x-auto">
        <div className="inline-flex gap-1 rounded-2xl bg-gray-100 p-1">
          {[
            { id: 'geral', label: 'Identidade e negócio', icon: Building2 },
            { id: 'produtos', label: 'Produtos e preços', icon: DollarSign },
            { id: 'politicas', label: 'Horários e prazos', icon: ShieldCheck },
            { id: 'canais', label: 'Contato e atendimento humano', icon: PhoneCall },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
        </div>

        {/* Tab 1: Identidade & Geral */}
        {activeTab === 'geral' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <h3 className="font-display text-lg font-bold text-gray-900">Identidade e negócio</h3>
            <p className="text-xs text-gray-500 mt-0.5">Quem é a empresa e como o atendente deve falar.</p>
          </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                Nome da Empresa:
              </label>
              <input
                type="text"
                value={formData.nomeEmpresa}
                onChange={(e) => handleFieldChange('nomeEmpresa', e.target.value)}
                disabled={isConfigReadOnly}
                className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                Nicho / Segmento:
              </label>
              <input
                type="text"
                value={formData.nicho}
                onChange={(e) => handleFieldChange('nicho', e.target.value)}
                disabled={isConfigReadOnly}
                className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                Slogan / Proposta de Valor:
              </label>
              <input
                type="text"
                value={formData.slogan || ''}
                onChange={(e) => handleFieldChange('slogan', e.target.value)}
                placeholder="Ex: Seu melhor sorriso com tecnologia de ponta..."
                disabled={isConfigReadOnly}
                className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                Tom de Voz Comercial Desejado:
              </label>
              <input
                type="text"
                value={formData.tomDeVoz || ''}
                onChange={(e) => handleFieldChange('tomDeVoz', e.target.value)}
                placeholder="Ex: Consultivo, empático, acolhedor, elegante, formal..."
                disabled={isConfigReadOnly}
                className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>
        )}

        {/* Tab 2: Produtos, Preços & Promoções */}
        {activeTab === 'produtos' && (
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-gray-900">Produtos e preços</h3>
              <p className="text-xs text-gray-500 mt-0.5">O que a empresa vende, quanto custa e como se paga.</p>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                Produtos / serviços disponíveis (base oficial do atendente):
              </label>
              <textarea
                rows={5}
                value={formData.produtosServicos}
                onChange={(e) => handleFieldChange('produtosServicos', e.target.value)}
                disabled={isConfigReadOnly}
                className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl p-3.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 font-mono leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                  Tabela de Preços / Planos:
                </label>
                <textarea
                  rows={4}
                  value={formData.precos}
                  onChange={(e) => handleFieldChange('precos', e.target.value)}
                  disabled={isConfigReadOnly}
                  className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl p-3.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                  Promoções & Condições Especiais:
                </label>
                <textarea
                  rows={4}
                  value={formData.promocoes}
                  onChange={(e) => handleFieldChange('promocoes', e.target.value)}
                  disabled={isConfigReadOnly}
                  className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl p-3.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                Formas de Pagamento Aceitas:
              </label>
              <input
                type="text"
                value={formData.formasPagamento}
                onChange={(e) => handleFieldChange('formasPagamento', e.target.value)}
                disabled={isConfigReadOnly}
                className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        )}

        {/* Tab 3: Horários, Prazos & Garantias */}
        {activeTab === 'politicas' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <h3 className="font-display text-lg font-bold text-gray-900">Horários e prazos</h3>
            <p className="text-xs text-gray-500 mt-0.5">Quando e onde atender, prazos, garantias e trocas.</p>
          </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                Horários de Funcionamento & Atendimento:
              </label>
              <input
                type="text"
                value={formData.horarios}
                onChange={(e) => handleFieldChange('horarios', e.target.value)}
                disabled={isConfigReadOnly}
                className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                Endereço / Localização:
              </label>
              <input
                type="text"
                value={formData.endereco}
                onChange={(e) => handleFieldChange('endereco', e.target.value)}
                disabled={isConfigReadOnly}
                className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                Prazos de Entrega / Agendamento:
              </label>
              <input
                type="text"
                value={formData.prazos}
                onChange={(e) => handleFieldChange('prazos', e.target.value)}
                disabled={isConfigReadOnly}
                className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                Garantias Reais:
              </label>
              <input
                type="text"
                value={formData.garantias}
                onChange={(e) => handleFieldChange('garantias', e.target.value)}
                disabled={isConfigReadOnly}
                className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                Política de Troca / Retoque / Cancelamento:
              </label>
              <textarea
                rows={2}
                value={formData.politicaTroca}
                onChange={(e) => handleFieldChange('politicaTroca', e.target.value)}
                disabled={isConfigReadOnly}
                className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl p-3 text-sm text-gray-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        )}

        {/* Tab 4: Canais, FAQ & Transbordo */}
        {activeTab === 'canais' && (
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-gray-900">Contato e atendimento humano</h3>
              <p className="text-xs text-gray-500 mt-0.5">Canais, perguntas frequentes e quando passar para uma pessoa.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                  WhatsApp Comercial Oficial:
                </label>
                <input
                  type="text"
                  value={formData.whatsapp}
                  onChange={(e) => handleFieldChange('whatsapp', e.target.value)}
                  disabled={isConfigReadOnly}
                  className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                  Instagram / Redes:
                </label>
                <input
                  type="text"
                  value={formData.instagram || ''}
                  onChange={(e) => handleFieldChange('instagram', e.target.value)}
                  disabled={isConfigReadOnly}
                  className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                  Link de Pagamento / Checkout / Agendamento:
                </label>
                <input
                  type="text"
                  value={formData.linkPagamento || ''}
                  onChange={(e) => handleFieldChange('linkPagamento', e.target.value)}
                  disabled={isConfigReadOnly}
                  className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                  Regras para passar para atendimento humano:
                </label>
                <input
                  type="text"
                  value={formData.atendimentoHumano}
                  onChange={(e) => handleFieldChange('atendimentoHumano', e.target.value)}
                  disabled={isConfigReadOnly}
                  className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                Perguntas Frequentes (FAQ):
              </label>
              <textarea
                rows={4}
                value={formData.perguntasFrequentes}
                onChange={(e) => handleFieldChange('perguntasFrequentes', e.target.value)}
                disabled={isConfigReadOnly}
                className="w-full disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 bg-white border border-gray-200 rounded-xl p-3.5 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 font-mono leading-relaxed"
              />
            </div>
          </div>
        )}

        {/* Save Footer */}
        {renderNotice('save')}
        <div className="mt-6 pt-4 border-t border-gray-200 flex items-center justify-between gap-3">
          <div className="text-xs text-gray-500">
            Depois de editar, clique em Salvar para o atendente usar as mudanças.
          </div>
          <button
            onClick={handleSave}
            disabled={isConfigReadOnly}
            className="disabled:cursor-not-allowed disabled:opacity-50 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm flex items-center gap-2 transition-all"
          >
            {savedFeedback ? (
              <>
                <Check className="w-4 h-4" /> Alterações salvas!
              </>
            ) : (
              <>
                <Save className="w-4 h-4" /> Salvar base de conhecimento
              </>
            )}
          </button>
        </div>
      </div>

      {/* JSON Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-gray-900 text-base">Importar base de conhecimento em JSON</h3>
                  <p className="text-xs text-gray-500">Cole seu JSON de empresa/produtos ou carregue um arquivo .json</p>
                </div>
              </div>
              <button
                onClick={() => setShowImportModal(false)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            {importError && (
              <div className="bg-red-50 text-red-700 text-xs p-3 rounded-xl border border-red-200">
                {importError}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-gray-700">Cole o JSON estruturado:</label>
                <label className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer flex items-center gap-1">
                  <Upload className="w-3.5 h-3.5" /> Carregar arquivo .json
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <textarea
                rows={10}
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder='{\n  "empresa": { "nome": "...", "nicho": "..." },\n  "produtos": [ ... ],\n  "motorDeVendas": { ... }\n}'
                className="w-full bg-white border border-gray-200 rounded-xl p-3 text-xs font-mono text-gray-900 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                onClick={handleApplyImportedJson}
                disabled={!importJsonText.trim()}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2"
              >
                <Check className="w-4 h-4" /> Aplicar e salvar base
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

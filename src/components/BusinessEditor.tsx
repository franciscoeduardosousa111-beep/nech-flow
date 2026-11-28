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
  const [editorNotice, setEditorNotice] = useState<{ type: 'warning' | 'error'; text: string } | null>(null);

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
      });
    }
  };

  const handleSelectPreset = (preset: BusinessConfig) => {
    setEditorNotice(null);
    setFormData(preset);
    onUpdateConfig(preset);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  const handleAiGenerate = async () => {
    if (!aiPromptInput.trim() || isGeneratingAi) return;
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
        });
      }
    } catch (err: any) {
      console.error(err);
      setEditorNotice({
        type: 'error',
        text: err?.message || 'Houve um erro ao gerar a configuração com IA. Tente novamente.',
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

  return (
    <div className="space-y-6">
      {/* Top Bar: 1-Click Niche Presets */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200 pb-4 mb-4">
          <div>
            <h3 className="font-bold text-gray-900 text-lg flex items-center gap-2">
              <Building2 className="w-5 h-5 text-indigo-600" />
              <span>Modelos Prontos por Nicho (Item 14 do Prompt)</span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Alterne instantaneamente o nicho da empresa ou use o gerador de IA para qualquer ramo de atividade.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setImportError(null);
                setShowImportModal(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold flex items-center gap-1.5 border border-indigo-200 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" /> Importar JSON
            </button>
            <button
              onClick={exportJson}
              className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold flex items-center gap-1.5 border border-gray-300 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Exportar JSON
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
            >
              {savedFeedback ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Salvo com Sucesso!
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" /> Salvar Base de Dados
                </>
              )}
            </button>
          </div>
        </div>

        {/* Niche Presets Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2">
          {NICHE_PRESETS.map((preset) => {
            const isSelected = formData.id === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => handleSelectPreset(preset)}
                className={`p-2.5 rounded-xl border flex flex-col items-center justify-center text-center gap-1.5 transition-all text-xs font-medium ${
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
            <span>Gerar Base de Conhecimento para Qualquer Outro Nicho com IA:</span>
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={aiPromptInput}
              onChange={(e) => setAiPromptInput(e.target.value)}
              placeholder="Ex: Pet Shop & Hotelzinho Canino 24h, Fotógrafo de Casamento, Energia Solar Residencial..."
              className="flex-1 bg-gray-50 border border-gray-300 rounded-lg px-4 py-2 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-600 focus:bg-white"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAiGenerate();
              }}
            />
            <button
              onClick={handleAiGenerate}
              disabled={isGeneratingAi || !aiPromptInput.trim()}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50 transition-all shadow-sm shrink-0"
            >
              {isGeneratingAi ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 animate-spin" /> Gerando Base Completa...
                </>
              ) : (
                <>
                  <Zap className="w-3.5 h-3.5" /> Criar Empresa com IA (2s)
                </>
              )}
            </button>
          </div>

          {editorNotice && (
            <div
              className={`mt-3 p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                editorNotice.type === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{editorNotice.text}</span>
              </div>
              <button onClick={() => setEditorNotice(null)} className="font-bold opacity-70 hover:opacity-100">
                ✕
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Form Tabs */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        {/* Navigation Sub-Tabs */}
        <div className="flex gap-2 border-b border-gray-200 pb-3 mb-6 overflow-x-auto">
          {[
            { id: 'geral', label: '1. Identidade & Negócio', icon: Building2 },
            { id: 'produtos', label: '2. Produtos, Preços & Promoções', icon: DollarSign },
            { id: 'politicas', label: '3. Horários, Prazos & Garantias', icon: ShieldCheck },
            { id: 'canais', label: '4. WhatsApp, FAQ & Transbordo Humano', icon: PhoneCall },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold'
                    : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Identidade & Geral */}
        {activeTab === 'geral' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                Nome da Empresa:
              </label>
              <input
                type="text"
                value={formData.nomeEmpresa}
                onChange={(e) => handleFieldChange('nomeEmpresa', e.target.value)}
                className="w-full bg-white border border-gray-300 rounded-lg px-3.5 py-2 text-xs text-gray-900 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                Nicho / Segmento:
              </label>
              <input
                type="text"
                value={formData.nicho}
                onChange={(e) => handleFieldChange('nicho', e.target.value)}
                className="w-full bg-white border border-gray-300 rounded-lg px-3.5 py-2 text-xs text-gray-900 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                Slogan / Proposta de Valor:
              </label>
              <input
                type="text"
                value={formData.slogan || ''}
                onChange={(e) => handleFieldChange('slogan', e.target.value)}
                placeholder="Ex: Seu melhor sorriso com tecnologia de ponta..."
                className="w-full bg-white border border-gray-300 rounded-lg px-3.5 py-2 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                Tom de Voz Comercial Desejado:
              </label>
              <input
                type="text"
                value={formData.tomDeVoz || ''}
                onChange={(e) => handleFieldChange('tomDeVoz', e.target.value)}
                placeholder="Ex: Consultivo, empático, acolhedor, elegante, formal..."
                className="w-full bg-white border border-gray-300 rounded-lg px-3.5 py-2 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>
          </div>
        )}

        {/* Tab 2: Produtos, Preços & Promoções */}
        {activeTab === 'produtos' && (
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                Produtos / Serviços Disponíveis (Base oficial do Robô):
              </label>
              <textarea
                rows={5}
                value={formData.produtosServicos}
                onChange={(e) => handleFieldChange('produtosServicos', e.target.value)}
                className="w-full bg-white border border-gray-300 rounded-lg p-3.5 text-xs text-gray-900 focus:outline-none focus:border-indigo-600 font-mono leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Tabela de Preços / Planos:
                </label>
                <textarea
                  rows={4}
                  value={formData.precos}
                  onChange={(e) => handleFieldChange('precos', e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-lg p-3.5 text-xs text-gray-900 focus:outline-none focus:border-indigo-600 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Promoções & Condições Especiais:
                </label>
                <textarea
                  rows={4}
                  value={formData.promocoes}
                  onChange={(e) => handleFieldChange('promocoes', e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-lg p-3.5 text-xs text-gray-900 focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                Formas de Pagamento Aceitas:
              </label>
              <input
                type="text"
                value={formData.formasPagamento}
                onChange={(e) => handleFieldChange('formasPagamento', e.target.value)}
                className="w-full bg-white border border-gray-300 rounded-lg px-3.5 py-2 text-xs text-gray-900 focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>
        )}

        {/* Tab 3: Horários, Prazos & Garantias */}
        {activeTab === 'politicas' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                Horários de Funcionamento & Atendimento:
              </label>
              <input
                type="text"
                value={formData.horarios}
                onChange={(e) => handleFieldChange('horarios', e.target.value)}
                className="w-full bg-white border border-gray-300 rounded-lg px-3.5 py-2 text-xs text-gray-900 focus:outline-none focus:border-indigo-600"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                Endereço / Localização:
              </label>
              <input
                type="text"
                value={formData.endereco}
                onChange={(e) => handleFieldChange('endereco', e.target.value)}
                className="w-full bg-white border border-gray-300 rounded-lg px-3.5 py-2 text-xs text-gray-900 focus:outline-none focus:border-indigo-600"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                Prazos de Entrega / Agendamento:
              </label>
              <input
                type="text"
                value={formData.prazos}
                onChange={(e) => handleFieldChange('prazos', e.target.value)}
                className="w-full bg-white border border-gray-300 rounded-lg px-3.5 py-2 text-xs text-gray-900 focus:outline-none focus:border-indigo-600"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                Garantias Reais:
              </label>
              <input
                type="text"
                value={formData.garantias}
                onChange={(e) => handleFieldChange('garantias', e.target.value)}
                className="w-full bg-white border border-gray-300 rounded-lg px-3.5 py-2 text-xs text-gray-900 focus:outline-none focus:border-indigo-600"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                Política de Troca / Retoque / Cancelamento:
              </label>
              <textarea
                rows={2}
                value={formData.politicaTroca}
                onChange={(e) => handleFieldChange('politicaTroca', e.target.value)}
                className="w-full bg-white border border-gray-300 rounded-lg p-3 text-xs text-gray-900 focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>
        )}

        {/* Tab 4: Canais, FAQ & Transbordo */}
        {activeTab === 'canais' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  WhatsApp Comercial Oficial:
                </label>
                <input
                  type="text"
                  value={formData.whatsapp}
                  onChange={(e) => handleFieldChange('whatsapp', e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-lg px-3.5 py-2 text-xs text-gray-900 focus:outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Instagram / Redes:
                </label>
                <input
                  type="text"
                  value={formData.instagram || ''}
                  onChange={(e) => handleFieldChange('instagram', e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-lg px-3.5 py-2 text-xs text-gray-900 focus:outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Link de Pagamento / Checkout / Agendamento:
                </label>
                <input
                  type="text"
                  value={formData.linkPagamento || ''}
                  onChange={(e) => handleFieldChange('linkPagamento', e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-lg px-3.5 py-2 text-xs text-gray-900 focus:outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Regras de Transbordo / Atendimento Humano (Regra 16):
                </label>
                <input
                  type="text"
                  value={formData.atendimentoHumano}
                  onChange={(e) => handleFieldChange('atendimentoHumano', e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-lg px-3.5 py-2 text-xs text-gray-900 focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                Perguntas Frequentes (FAQ):
              </label>
              <textarea
                rows={4}
                value={formData.perguntasFrequentes}
                onChange={(e) => handleFieldChange('perguntasFrequentes', e.target.value)}
                className="w-full bg-white border border-gray-300 rounded-lg p-3.5 text-xs text-gray-900 focus:outline-none focus:border-indigo-600 font-mono leading-relaxed"
              />
            </div>
          </div>
        )}

        {/* Save Footer */}
        <div className="mt-6 pt-4 border-t border-gray-200 flex items-center justify-between">
          <div className="text-xs text-gray-500">
            Todas as alterações são aplicadas instantaneamente ao robô comercial.
          </div>
          <button
            onClick={handleSave}
            className="px-6 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs flex items-center gap-2 transition-all shadow-sm"
          >
            {savedFeedback ? (
              <>
                <Check className="w-4 h-4" /> Alterações Salvas!
              </>
            ) : (
              <>
                <Save className="w-4 h-4" /> Salvar Base de Conhecimento
              </>
            )}
          </button>
        </div>
      </div>

      {/* JSON Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-sm">Importar Base de Conhecimento em JSON</h3>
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
              <div className="bg-red-50 text-red-700 text-xs p-3 rounded-lg border border-red-200">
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
                className="w-full bg-gray-50 border border-gray-300 rounded-xl p-3 text-xs font-mono text-gray-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                onClick={handleApplyImportedJson}
                disabled={!importJsonText.trim()}
                className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
              >
                <Check className="w-3.5 h-3.5" /> Aplicar e Salvar Base
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

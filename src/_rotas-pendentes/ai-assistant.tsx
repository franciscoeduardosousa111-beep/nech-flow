import { BusinessEditor } from '../components/BusinessEditor';
import { ChatSimulator } from '../components/ChatSimulator';
import { ObjectionLab } from '../components/ObjectionLab';
import { PromptInspector } from '../components/PromptInspector';

export default function AtendenteIA() {
  const [activeTab, setActiveTab] = React.useState<'business' | 'chat' | 'objection' | 'prompt'>('business');

  return (
    <div className="min-h-screen p-4">
      <div className="flex border-b border-slate-700/80 pb-4 mb-6">
        <button
          onClick={() => setActiveTab('business')}
          className={activeTab === 'business'
            ? 'text-indigo-600 font-semibold border-b-2 border-indigo-600'
            : 'text-slate-400 hover:text-indigo-300'}
        >
          Business Editor
        </button>
        <button
          onClick={() => setActiveTab('chat')}
          className={activeTab === 'chat'
            ? 'text-indigo-600 font-semibold border-b-2 border-indigo-600'
            : 'text-slate-400 hover:text-indigo-300'}
        >
          Chat Simulator
        </button>
        <button
          onClick={() => setActiveTab('objection')}
          className={activeTab === 'objection'
            ? 'text-indigo-600 font-semibold border-b-2 border-indigo-600'
            : 'text-slate-400 hover:text-indigo-300'}
        >
          Objection Lab
        </button>
        <button
          onClick={() => setActiveTab('prompt')}
          className={activeTab === 'prompt'
            ? 'text-indigo-600 font-semibold border-b-2 border-indigo-600'
            : 'text-slate-400 hover:text-indigo-300'}
        >
          Prompt Inspector
        </button>
      </div>

      {activeTab === 'business' && <BusinessEditor />}
      {activeTab === 'chat' && <ChatSimulator />}
      {activeTab === 'objection' && <ObjectionLab />}
      {activeTab === 'prompt' && <PromptInspector />}
    </div>
  );
}
import fs from 'fs';

const path = 'src/App.tsx';
const lines = fs.readFileSync(path, 'utf8').split('\n');

// Localizar marcadores (1-based -> 0-based)
const idxApp = lines.findIndex((l) => l.includes('export default function App()'));
const idxStart = lines.findIndex((l) => l.includes("const [activeTab, setActiveTab] = useState<AppTab>('chat');"));
const idxRole = lines.findIndex((l) => l.includes('const roleDisplayName = (role: string | null) =>'));
// FIM: o '};' que fecha roleDisplayName = idxRole + 6 (5 linhas de corpo + '};')
// Procurar o primeiro '};' após idxRole
let idxEnd = -1;
for (let i = idxRole + 1; i < lines.length; i++) {
  if (lines[i].trim() === '};') {
    idxEnd = i;
    break;
  }
}
// return ( logo após
let idxReturn = -1;
for (let i = idxEnd + 1; i < lines.length; i++) {
  if (lines[i].trim() === 'return (') {
    idxReturn = i;
    break;
  }
}

console.log(JSON.stringify({ idxApp, idxStart, idxRole, idxEnd, idxReturn }));

const destructure =
  "  const { activeTab, setActiveTab, sandboxBusinessConfig, setSandboxBusinessConfig, sandboxLeads, setSandboxLeads, authStatus, setAuthStatus, authAccessToken, setAuthAccessToken, sessionProfile, setSessionProfile, activeCompanyId, setActiveCompanyId, activeWorkspace, setActiveWorkspace, workspaceError, setWorkspaceError, isAuthenticatedWorkspace, currentWorkspaceRole, isViewerRole, canEditAgentConfig, activeBusinessConfig, activeLeads, getSandboxLeadsStorageKey, getDefaultSandboxLeadsForBusiness, readCompanySandboxLeads, loadCompanyWorkspace, handleLoginSuccess, handleLogout, handleOpenCompanyWorkspace, refreshActiveLeads, triggerLeadWebhooks, handleSaveLead, handleUpdateLead, handleDeleteLead, handleAddSampleLeads, handleSaveCompanyConfig, handleSendPromptToChat, roleDisplayName } = useSession();";

// Reconstruir: [0..idxApp] + destructure + linha em branco + [idxReturn..fim]
const before = lines.slice(0, idxApp + 1);
const after = lines.slice(idxReturn);
const result = [...before, destructure, '', ...after].join('\n');

fs.writeFileSync(path, result, 'utf8');
console.log('OK: arquivo reescrito.');
import { useMemo, useState } from 'react';
import { useSession } from '../app/SessionProvider';
import { DEFAULT_VERTICAL, comModulosDaEmpresa, isVerticalKey, verticals, type VerticalDefinition, type VerticalKey } from '../config/verticals';

const STORAGE_KEY = 'nech_flow_vertical';

function readDemoVertical(): VerticalKey {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isVerticalKey(saved)) return saved;
  } catch {
    // armazenamento indisponível: usa o padrão
  }
  return DEFAULT_VERTICAL;
}

/**
 * Segmento (vertical) em uso.
 * - Com empresa real aberta: vem do workspace (campo `vertical` da empresa).
 * - Modo demonstração pós-diagnóstico: usa o setor do diagnóstico salvo.
 * - Modo demonstração padrão: estado local do navegador (padrão odontologia).
 */
export function useVertical(): {
  key: VerticalKey;
  data: VerticalDefinition;
  isFromCompany: boolean;
  setDemoVertical: (next: VerticalKey) => void;
} {
  const { activeWorkspace, isAuthenticatedWorkspace, demoDiagnostico, isDemoDiagnostico } = useSession();
  const [demoKey, setDemoKey] = useState<VerticalKey>(readDemoVertical);

  const companyValue = isAuthenticatedWorkspace ? activeWorkspace?.company?.vertical : undefined;
  const isFromCompany = isVerticalKey(companyValue);

  let key: VerticalKey;
  if (isFromCompany) {
    key = companyValue;
  } else if (isDemoDiagnostico && demoDiagnostico) {
    // Modo demo pós-diagnóstico: usa o setor do diagnóstico
    key = demoDiagnostico.setor;
  } else {
    // Modo demo padrão (sem diagnóstico)
    key = demoKey;
  }

  const setDemoVertical = (next: VerticalKey) => {
    if (!isVerticalKey(next)) return;
    setDemoKey(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // sem armazenamento: vale só até recarregar a página
    }
  };

  // Módulos ligados pelo SuperAdmin para esta empresa (vazio = padrão do setor).
  const companyModules = isAuthenticatedWorkspace ? activeWorkspace?.company?.enabled_modules : undefined;
  
  // No modo demo pós-diagnóstico, usa os módulos do diagnóstico
  let data: VerticalDefinition;
  if (isDemoDiagnostico && demoDiagnostico) {
    data = useMemo(() => comModulosDaEmpresa(verticals[key], demoDiagnostico.modulos), [key, demoDiagnostico?.modulos]);
  } else {
    data = useMemo(() => comModulosDaEmpresa(verticals[key], companyModules), [key, companyModules]);
  }

  return { key, data, isFromCompany, setDemoVertical };
}

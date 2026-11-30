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
 * - Modo demonstração: estado local do navegador (padrão odontologia).
 */
export function useVertical(): {
  key: VerticalKey;
  data: VerticalDefinition;
  isFromCompany: boolean;
  setDemoVertical: (next: VerticalKey) => void;
} {
  const { activeWorkspace, isAuthenticatedWorkspace } = useSession();
  const [demoKey, setDemoKey] = useState<VerticalKey>(readDemoVertical);

  const companyValue = isAuthenticatedWorkspace ? activeWorkspace?.company?.vertical : undefined;
  const isFromCompany = isVerticalKey(companyValue);
  const key: VerticalKey = isVerticalKey(companyValue) ? companyValue : demoKey;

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
  const data = useMemo(() => comModulosDaEmpresa(verticals[key], companyModules), [key, companyModules]);

  return { key, data, isFromCompany, setDemoVertical };
}

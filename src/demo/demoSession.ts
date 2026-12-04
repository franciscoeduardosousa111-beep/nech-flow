/**
 * Lógica pura da sessão de demonstração pós-diagnóstico.
 * Sem React, sem storage, sem rede, sem IA.
 * Usado pelo SessionProvider e componentes do modo demo.
 */

import {
  verticals,
  VerticalKey,
  ModuloVertical,
  VerticalDefinition,
  temModulo,
  MODULOS_DISPONIVEIS,
  isVerticalKey,
} from '../config/verticals';
import { ModuloChave, isModuloChave, getModuloDescricao, MODULOS_ORDEM } from './moduleDescriptions';
import { ResultadoDiagnostico, RespostasQuiz } from './quizDiagnostico';

/** Diagnóstico salvo para a sessão de demonstração. */
export interface DiagnosticoDemo {
  /** Setor do negócio (chave da vertical). */
  setor: VerticalKey;
  /** Tamanho da equipe (string bruta do quiz). */
  tamanho: string;
  /** Módulos ATIVOS (recomendados ∩ módulos do setor; fallback = módulos do setor). */
  modulos: ModuloVertical[];
}

/** Retorna os módulos ATIVOS para o setor, aplicando a regra 7. */
export function modulosAtivosDaDemo(setor: VerticalKey, recomendados: ModuloChave[]): ModuloVertical[] {
  const v = verticals[setor];
  const modulosDoSetor = v.modulos;

  // Interseção: recomendados ∩ módulos do setor
  const ativos = recomendados
    .filter((r) => isModuloChave(r))
    .filter((r) => modulosDoSetor.includes(r as ModuloVertical));

  // Se interseção vazia, ATIVOS = módulos do setor
  return ativos.length > 0 ? ativos : modulosDoSetor;
}

/** Retorna os módulos BLOQUEADOS (módulos do setor - ATIVOS). */
export function modulosBloqueadosDaDemo(setor: VerticalKey, ativos: ModuloVertical[]): ModuloVertical[] {
  const v = verticals[setor];
  const modulosDoSetor = v.modulos;
  const ativosSet = new Set(ativos);
  return modulosDoSetor.filter((m) => !ativosSet.has(m));
}

/** Valida e parseia o diagnóstico salvo no localStorage. */
export function parseDiagnosticoSalvo(raw: unknown): DiagnosticoDemo | null {
  if (!raw || typeof raw !== 'object') return null;

  const obj = raw as Record<string, unknown>;

  // Valida setor
  const setor = obj.setor;
  if (!isVerticalKey(setor)) return null;

  // Valida tamanho (string não-vazia)
  const tamanho = obj.tamanho;
  if (typeof tamanho !== 'string' || tamanho.trim() === '') return null;

  // Valida modulos (array de chaves válidas)
  const modulosRaw = obj.modulos;
  if (!Array.isArray(modulosRaw)) return null;

  const modulosValidos: ModuloVertical[] = [];
  for (const m of modulosRaw) {
    if (isModuloChave(m) && temModulo(verticals[setor], m as ModuloVertical)) {
      modulosValidos.push(m as ModuloVertical);
    }
  }

  // Re-aplica a regra 7: garante que módulos inválidos/fora do setor são removidos
  const ativos = modulosAtivosDaDemo(setor, modulosValidos as ModuloChave[]);

  return {
    setor,
    tamanho: tamanho.trim(),
    modulos: ativos,
  };
}

/** Constrói o DiagnosticoDemo a partir das respostas do quiz e do resultado. */
export function montarDiagnosticoDemo(respostas: RespostasQuiz, resultado: ResultadoDiagnostico): DiagnosticoDemo {
  const recomendados = resultado.modulosRecomendados.map((m) => m.chave);
  const ativos = modulosAtivosDaDemo(respostas.setor, recomendados);

  return {
    setor: respostas.setor,
    tamanho: respostas.tamanho,
    modulos: ativos,
  };
}

/** Estado de um módulo na demo: 'ativo' | 'bloqueado' | 'fora_do_setor'. */
export type EstadoModuloDemo = 'ativo' | 'bloqueado' | 'fora_do_setor';

/** Retorna o estado de um módulo na demonstração para o diagnóstico dado. */
export function estadoDoModuloNaDemo(diag: DiagnosticoDemo, modulo: ModuloVertical): EstadoModuloDemo {
  const v = verticals[diag.setor];
  const modulosDoSetor = v.modulos;

  // Módulo não existe para este setor
  if (!modulosDoSetor.includes(modulo)) {
    return 'fora_do_setor';
  }

  // Módulo está nos ATIVOS
  if (diag.modulos.includes(modulo)) {
    return 'ativo';
  }

  // Módulo existe no setor mas não está ativo = BLOQUEADO
  return 'bloqueado';
}

/**
 * Retorna a lista de módulos que devem aparecer no menu na demonstração,
 * junto com a informação se cada um está bloqueado (locked).
 * Cada módulo do setor aparece exatamente uma vez.
 * Módulos fora do setor NUNCA aparecem.
 */
export function modulosDoMenuNaDemo(diag: DiagnosticoDemo): Array<{ modulo: ModuloVertical; locked: boolean }> {
  const v = verticals[diag.setor];
  const modulosDoSetor = v.modulos;

  return modulosDoSetor.map((modulo) => ({
    modulo,
    locked: estadoDoModuloNaDemo(diag, modulo) === 'bloqueado',
  }));
}
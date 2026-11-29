// Funções puras da meta de vendas (Financeiro): quanto falta, quanto passou e a porcentagem.
// Sem rede: pode ser testada sozinha. Tudo em centavos inteiros.

export type GoalStatus = {
  /** Porcentagem inteira (arredondada para baixo); pode passar de 100. */
  percent: number;
  /** Largura da barra: de 0 a 100. */
  barPercent: number;
  /** Quanto falta para a meta (0 quando já foi batida). */
  remainingCents: number;
  /** Quanto passou da meta (0 enquanto não foi batida). */
  overCents: number;
  reached: boolean;
};

/** Situação da meta. Com meta inválida (vazia ou menor que 1), devolve null. */
export function describeGoalStatus(targetCents: number | null, paidCents: number): GoalStatus | null {
  if (targetCents === null || !Number.isSafeInteger(targetCents) || targetCents < 1) return null;
  const paid = Number.isSafeInteger(paidCents) && paidCents > 0 ? paidCents : 0;
  const percent = Math.floor((paid * 100) / targetCents);
  const reached = paid >= targetCents;
  return {
    percent,
    barPercent: Math.min(100, percent),
    remainingCents: reached ? 0 : targetCents - paid,
    overCents: reached ? paid - targetCents : 0,
    reached,
  };
}

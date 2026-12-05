import React from 'react';

export type BadgeTone = 'success' | 'danger' | 'warning' | 'info' | 'brand' | 'muted';

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: 'bg-emerald-100 text-emerald-700',
  danger: 'bg-red-100 text-red-700',
  warning: 'bg-amber-100 text-amber-700',
  info: 'bg-sky-100 text-sky-700',
  brand: 'bg-indigo-100 text-indigo-700',
  muted: 'bg-gray-100 text-gray-600',
};

interface BadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}

/**
 * Badge (etiqueta) no estilo do protótipo.
 * Tons: success | danger | warning | info | brand | muted
 * Formato pílula, texto 10px.
 */
export function Badge({ children, tone = 'muted', className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
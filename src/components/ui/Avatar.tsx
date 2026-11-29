import React from 'react';

/** "Maria da Silva" -> "MS". Nome vazio vira "?". */
export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
  return (first + last).toLocaleUpperCase('pt-BR');
}

const SIZE_CLASS = {
  md: 'h-10 w-10 text-xs',
  lg: 'h-16 w-16 text-xl',
} as const;

interface AvatarProps {
  name: string | null | undefined;
  size?: keyof typeof SIZE_CLASS;
}

/** Círculo com as iniciais do nome. */
export function Avatar({ name, size = 'md' }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-indigo-200 bg-indigo-100 font-display font-bold text-indigo-700 ${SIZE_CLASS[size]}`}
    >
      {initialsOf(name)}
    </span>
  );
}

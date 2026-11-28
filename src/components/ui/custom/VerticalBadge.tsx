import React from 'react';

interface VerticalBadgeProps {
  label: string;
  vertical?: string;
}

function getBackgroundColor(vertical?: string) {
  if (vertical === 'odontologia') return 'rgba(79, 70, 229, 0.1)';
  if (vertical === 'padaria') return 'rgba(251, 191, 36, 0.1)';
  return 'rgba(34, 197, 94, 0.1)';
}

function getBorderColor(vertical?: string) {
  if (vertical === 'odontologia') return '1px solid rgba(79, 70, 229, 0.3)';
  if (vertical === 'padaria') return '1px solid rgba(251, 191, 36, 0.3)';
  return '1px solid rgba(34, 197, 94, 0.3)';
}

export function VerticalBadge({ label, vertical }: VerticalBadgeProps) {
  const verticals: Record<string, string> = {
    odontologia: 'Odontologia',
    padaria: 'Padaria',
    imobiliaria: 'Imobiliária',
  };

  const displayVertical = verticals[vertical] || vertical || 'Nech Flow';

  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold"
      style={{ background: getBackgroundColor(vertical), border: getBorderColor(vertical) }}
    >
      {displayVertical}
    </span>
  );
}
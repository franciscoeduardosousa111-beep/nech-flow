import React from 'react';
import { ChevronRight } from 'lucide-react';

interface BreadcrumbProps {
  /** Título da página atual; null mostra só "Visão geral". */
  title: string | null;
}

/** Caminho do topo: "Visão geral › Título da página". */
export function Breadcrumb({ title }: BreadcrumbProps) {
  return (
    <nav aria-label="Caminho" className="flex min-w-0 items-center gap-1.5 text-xs text-gray-500">
      <span className="shrink-0">Visão geral</span>
      {title && (
        <>
          <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
          <strong className="truncate font-semibold text-gray-900" aria-current="page">
            {title}
          </strong>
        </>
      )}
    </nav>
  );
}

import React from 'react';
import { VerticalBadge } from './VerticalBadge';

interface VerticalNavItem {
  id: string;
  label: string;
  icon: string;
  href?: string;
  onClick?: () => void;
}

export function VerticalNav({
  items,
  vertical,
  onSelect,
}: {
  items: VerticalNavItem[];
  vertical: string;
  onSelect: (id: string) => void;
}) {
  return (
    <nav className="space-y-2">
      {items.map((item) => (
        <button
          key={item.id}
          onClick={() => onSelect(item.id)}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            item.onClick ? 'cursor-pointer' : 'cursor-text'
          } ${vertical === item.id ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'}`}
        >
          <span className="w-3 h-3">
            {item.icon ? (
              <span
                className={`text-indigo-500 shrink-0 ${
                  vertical === item.id ? 'text-indigo-600' : 'opacity-50'
                }`}
              >
                {/* Icon would be rendered here via lucide-react */}
                {/* Using text representation for now */}
                {item.icon}
              </span>
            ) : (
              <span className="hidden" />
            )}
          </span>
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
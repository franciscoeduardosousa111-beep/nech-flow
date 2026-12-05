import React from 'react';
import { Search } from 'lucide-react';

interface SearchInputProps {
  placeholder?: string;
  onChange?: (value: string) => void;
  value?: string;
  className?: string;
  id?: string;
  [key: string]: unknown;
}

/**
 * Input de busca com lupa.
 * Não porte o Filters.tsx do protótipo (tem datas fixas de exemplo; fica para a tela de cada módulo).
 */
export function SearchInput({
  placeholder = 'Buscar...',
  value,
  onChange,
  className = '',
  id,
  ...rest
}: SearchInputProps) {
  const inputId = id || React.useId();

  return (
    <label htmlFor={inputId} className="relative w-full max-w-xs">
      <Search
        className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 pointer-events-none"
        aria-hidden="true"
      />
      <input
        id={inputId}
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        className="w-full min-h-[40px] rounded-[12px] border border-gray-200 bg-gray-50 pl-10 pr-4 py-2 text-sm text-gray-900 placeholder:text-gray-400 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50 hover:border-gray-300 ${className}"
        aria-label={placeholder}
        {...rest}
      />
    </label>
  );
}
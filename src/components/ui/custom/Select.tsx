import React from 'react';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  label?: string;
  error?: string;
  hint?: string;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  id?: string;
  'aria-describedby'?: string;
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLSelectElement>;
  disabled?: boolean;
  required?: boolean;
  [key: string]: unknown;
}

/**
 * Select no estilo do protótipo.
 * Altura mínima 40px, raio 12px, fundo secundário.
 * Suporte a aria-invalid (borda vermelha) via prop error.
 */
export function Select({
  label,
  error,
  hint,
  options,
  placeholder,
  className = '',
  id,
  'aria-describedby': ariaDescribedBy,
  value,
  onChange,
  disabled,
  required,
  ...rest
}: SelectProps) {
  const selectId = id || React.useId();
  const errorId = error ? `${selectId}-error` : undefined;
  const hintId = hint ? `${selectId}-hint` : undefined;
  const describedBy = [errorId, hintId, ariaDescribedBy].filter(Boolean).join(' ') || undefined;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className="mb-1.5 block text-xs font-medium text-gray-700">
          {label}
        </label>
      )}
      <select
        id={selectId}
        value={value}
        onChange={onChange}
        disabled={disabled}
        required={required}
        className={`w-full min-h-[40px] rounded-[12px] border bg-gray-50 px-3 py-2 text-sm text-gray-900 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50 appearance-none bg-no-repeat bg-right pr-10 ${error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'} ${className}`}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={describedBy}
        aria-errormessage={errorId}
        {...rest}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={errorId} className="mt-1.5 text-[11px] text-red-600" role="alert">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-[11px] text-gray-500">
          {hint}
        </p>
      )}
    </div>
  );
}
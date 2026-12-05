import React from 'react';

interface InputProps {
  label?: string;
  error?: string;
  hint?: string;
  className?: string;
  id?: string;
  'aria-describedby'?: string;
  placeholder?: string;
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  type?: string;
  disabled?: boolean;
  required?: boolean;
  [key: string]: unknown;
}

/**
 * Input no estilo do protótipo.
 * Altura mínima 40px, raio 12px, fundo secundário.
 * Suporte a aria-invalid (borda vermelha) via prop error.
 */
export function Input({
  label,
  error,
  hint,
  className = '',
  id,
  'aria-describedby': ariaDescribedBy,
  placeholder,
  value,
  onChange,
  type = 'text',
  disabled,
  required,
  ...rest
}: InputProps) {
  const inputId = id || React.useId();
  const errorId = error ? `${inputId}-error` : undefined;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const describedBy = [errorId, hintId, ariaDescribedBy].filter(Boolean).join(' ') || undefined;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-xs font-medium text-gray-700">
          {label}
        </label>
      )}
      <input
        id={inputId}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        disabled={disabled}
        required={required}
        className={`w-full min-h-[40px] rounded-[12px] border bg-gray-50 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50 ${error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : 'border-gray-200 hover:border-gray-300'} ${className}`}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={describedBy}
        aria-errormessage={errorId}
        {...rest}
      />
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
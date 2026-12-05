import React from 'react';

interface ToggleProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'checked'> {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/**
 * Toggle (switch) acessível.
 * role="switch", aria-checked.
 */
export function Toggle({ label, checked, onChange, disabled = false, id, 'aria-describedby': ariaDescribedBy, ...props }: ToggleProps) {
  const toggleId = id || React.useId();

  return (
    <label className="flex items-center gap-3 cursor-pointer" htmlFor={toggleId}>
      <input
        id={toggleId}
        type="checkbox"
        role="switch"
        checked={checked}
        aria-checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        aria-describedby={ariaDescribedBy}
        className="sr-only"
        {...props}
      />
      <span
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${checked ? 'bg-indigo-600 border-indigo-600' : 'bg-gray-200 border-gray-300'} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
        aria-hidden="true"
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-lg transition-transform duration-200 ${checked ? 'translate-x-6' : 'translate-x-1'}`}
        />
      </span>
      <span className="text-sm font-medium text-gray-900">{label}</span>
    </label>
  );
}
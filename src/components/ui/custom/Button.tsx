import React from 'react';

export type ButtonVariant = 'default' | 'primary' | 'ghost' | 'danger' | 'brand';
export type ButtonSize = 'sm' | 'md';

const BASE_CLASSES = 'inline-flex items-center justify-center font-semibold text-xs min-h-[38px] rounded-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  default: 'bg-gray-100 text-gray-900 hover:bg-gray-200 active:bg-gray-300',
  primary: 'bg-indigo-700 text-white hover:bg-indigo-800 active:bg-indigo-900',
  ghost: 'bg-transparent text-gray-700 hover:bg-gray-100 active:bg-gray-200',
  danger: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800',
  brand: 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white hover:from-indigo-700 hover:to-indigo-800 active:from-indigo-800 active:to-indigo-900',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3',
  md: 'px-4',
};

interface ButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  type?: 'button' | 'submit' | 'reset';
  'aria-busy'?: boolean;
  [key: string]: unknown;
}

/**
 * Botão base do tema Nech Flow.
 * Variantes: default | primary | ghost | danger | brand (gradiente indigo-600→indigo-700)
 * Altura mínima 38px, texto xs, font-semibold, raio 12px.
 */
export function Button(
  { variant = 'default', size = 'md', isLoading = false, className = '', children, disabled, type = 'button', 'aria-busy': ariaBusy, ...props }: ButtonProps
) {
  const isDisabled = disabled || isLoading;

  return (
    <button
      type={type}
      className={`${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      disabled={isDisabled}
      aria-busy={ariaBusy ?? isLoading}
      {...props}
    >
      {isLoading && (
        <svg
          className="mr-2 h-4 w-4 animate-spin"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      )}
      {children}
    </button>
  );
}
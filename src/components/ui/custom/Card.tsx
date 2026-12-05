import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

/**
 * Card base do tema Nech Flow.
 * Padding 24px, raio 24px, borda, sombra suave.
 * Hover com borda levemente mais forte.
 */
export function Card({ children, className = '', onClick }: CardProps) {
  const baseClasses = 'rounded-[24px] border border-gray-200 bg-white p-6 shadow-sm transition-all duration-200 hover:border-indigo-300 hover:shadow-md';

  if (onClick) {
    return (
      <button
        type="button"
        className={`${baseClasses} ${className} text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2`}
        onClick={onClick}
      >
        {children}
      </button>
    );
  }

  return <div className={`${baseClasses} ${className}`}>{children}</div>;
}
import React from 'react';

interface FieldErrorProps {
  message: string;
  id?: string;
}

/**
 * Texto de erro de campo (vermelho 11px).
 * Para uso standalone quando necessário fora de Input/Select.
 */
export function FieldError({ message, id }: FieldErrorProps) {
  return (
    <p id={id} className="text-[11px] text-red-600" role="alert">
      {message}
    </p>
  );
}
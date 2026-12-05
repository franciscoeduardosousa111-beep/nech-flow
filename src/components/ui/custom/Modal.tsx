import React from 'react';
import { X } from 'lucide-react';

export type ModalSize = 'default' | 'wide' | 'drawer';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  size?: ModalSize;
  showCloseButton?: boolean;
  closeOnOverlayClick?: boolean;
  closeOnEscape?: boolean;
}

/**
 * Modal acessível no estilo do protótipo.
 * - Esc fecha (closeOnEscape)
 * - Trava de foco com Tab
 * - Devolve o foco ao fechar
 * - Bloqueia rolagem do body e restaura
 * - Clique fora fecha (closeOnOverlayClick)
 * - role="dialog" aria-modal
 * - Modos: default (centralizado), wide (largura maior), drawer (lateral direita)
 * Sem timer.
 */
export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  size = 'default',
  showCloseButton = true,
  closeOnOverlayClick = true,
  closeOnEscape = true,
}: ModalProps) {
  const modalRef = React.useRef<HTMLDivElement>(null);
  const previousActiveElement = React.useRef<HTMLElement | null>(null);
  const bodyOverflow = React.useRef<string>('');

  // Focus trap
  const handleKeyDown = React.useCallback(
    (event: KeyboardEvent) => {
      if (!isOpen) return;

      if (event.key === 'Escape' && closeOnEscape) {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab') {
        const focusableElements = modalRef.current?.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );

        if (!focusableElements || focusableElements.length === 0) return;

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (event.shiftKey && document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        } else if (!event.shiftKey && document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    },
    [isOpen, closeOnEscape, onClose]
  );

  // Effects for open/close
  React.useEffect(() => {
    if (isOpen) {
      // Save previous active element
      previousActiveElement.current = document.activeElement as HTMLElement;

      // Block body scroll
      bodyOverflow.current = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      // Add event listeners
      document.addEventListener('keydown', handleKeyDown);

      // Focus first focusable element or close button
      setTimeout(() => {
        const focusable = modalRef.current?.querySelector<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        focusable?.focus();
      }, 0);
    } else {
      // Restore body scroll
      document.body.style.overflow = bodyOverflow.current;

      // Remove event listeners
      document.removeEventListener('keydown', handleKeyDown);

      // Restore focus
      previousActiveElement.current?.focus();
    }

    return () => {
      document.body.style.overflow = bodyOverflow.current;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  const sizeClasses: Record<ModalSize, string> = {
    default: 'max-w-lg',
    wide: 'max-w-3xl',
    drawer: 'max-w-md w-full',
  };

  const layoutClasses: Record<ModalSize, string> = {
    default: 'items-center justify-center',
    wide: 'items-center justify-center',
    drawer: 'items-end justify-end',
  };

  const animationClasses: Record<ModalSize, string> = {
    default: 'animate-in fade-in zoom-in-95 duration-200',
    wide: 'animate-in fade-in zoom-in-95 duration-200',
    drawer: 'animate-in slide-in-from-right duration-300',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      aria-describedby={description ? 'modal-description' : undefined}
    >
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/40 animate-in fade-in duration-200"
        onClick={closeOnOverlayClick ? onClose : undefined}
        aria-hidden="true"
      />

      {/* Modal Content */}
      <div
        ref={modalRef}
        className={`${layoutClasses[size]} ${animationClasses[size]} w-full mx-4 my-8 ${sizeClasses[size]}`}
      >
        <div className="w-full rounded-[24px] bg-white shadow-xl">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-gray-200 p-6">
            <div>
              <h2 id="modal-title" className="font-display text-lg font-semibold text-gray-900">
                {title}
              </h2>
              {description && (
                <p id="modal-description" className="mt-1 text-sm text-gray-500">
                  {description}
                </p>
              )}
            </div>
            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Body */}
          <div className="p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
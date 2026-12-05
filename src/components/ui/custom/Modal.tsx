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

// Elementos que recebem foco pelo teclado (desabilitados ficam de fora).
const FOCUSABLE_SELECTOR = [
  'button:not(:disabled)',
  '[href]',
  'input:not(:disabled):not([type="hidden"])',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function getFocusableElements(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => !element.closest('[hidden], [inert]')
  );
}

/**
 * Modal acessível no estilo do protótipo.
 * - Esc fecha (closeOnEscape)
 * - Trava de foco com Tab (ignora desabilitados e escondidos)
 * - Devolve o foco ao fechar
 * - Bloqueia a rolagem da página e restaura o valor anterior
 * - Clique fora fecha (closeOnOverlayClick)
 * - role="dialog" e aria-modal ficam no painel
 * - Modos: default (centralizado), wide (mais largo), drawer (lateral direita)
 * Sem timer.
 *
 * IMPORTANTE: todos os hooks ficam ANTES do "return null" (regra dos hooks do React).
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
  const panelRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  const descriptionId = React.useId();

  // Valores atuais lidos pelo listener sem refazer o efeito principal
  const onCloseRef = React.useRef(onClose);
  const closeOnEscapeRef = React.useRef(closeOnEscape);

  React.useEffect(() => {
    onCloseRef.current = onClose;
    closeOnEscapeRef.current = closeOnEscape;
  }, [onClose, closeOnEscape]);

  // Efeito principal: SÓ depende de isOpen
  React.useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      // Com mais de um modal aberto, só o de cima reage
      const dialogs = document.querySelectorAll('[role="dialog"]');
      if (dialogs.item(dialogs.length - 1) !== panelRef.current) return;

      if (event.key === 'Escape' && closeOnEscapeRef.current) {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab') {
        const focusable = getFocusableElements(panelRef.current);
        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (event.shiftKey && (active === first || !panelRef.current?.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || !panelRef.current?.contains(active))) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    // Foco inicial uma única vez (se algum campo com autoFocus já tomou o foco, respeita)
    const frameId = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel || panel.contains(document.activeElement)) return;
      (getFocusableElements(panel)[0] ?? panel).focus();
    });

    return () => {
      cancelAnimationFrame(frameId);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const sizeClasses: Record<ModalSize, string> = {
    default: 'max-w-lg rounded-[24px]',
    wide: 'max-w-3xl rounded-[24px]',
    drawer: 'h-full max-w-md rounded-l-[24px]',
  };

  const layoutClasses: Record<ModalSize, string> = {
    default: 'items-center justify-center p-5',
    wide: 'items-center justify-center p-5',
    drawer: 'items-stretch justify-end',
  };

  const animationClasses: Record<ModalSize, string> = {
    default: 'animate-in fade-in zoom-in-95 duration-200',
    wide: 'animate-in fade-in zoom-in-95 duration-200',
    drawer: 'animate-in slide-in-from-right duration-300',
  };

  return (
    <div className={`fixed inset-0 z-[70] flex ${layoutClasses[size]}`}>
      {/* Fundo escuro (atrás do painel) */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={closeOnOverlayClick ? onClose : undefined}
        aria-hidden="true"
      />

      {/* Painel (acima do fundo): role="dialog" e aria-modal ficam AQUI */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={`relative flex max-h-full w-full flex-col overflow-y-auto bg-white shadow-xl focus:outline-none ${sizeClasses[size]} ${animationClasses[size]}`}
      >
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 p-6">
          <div>
            <h2 id={titleId} className="font-display text-lg font-semibold text-gray-900">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-sm text-gray-500">
                {description}
              </p>
            )}
          </div>
          {showCloseButton && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Conteúdo */}
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

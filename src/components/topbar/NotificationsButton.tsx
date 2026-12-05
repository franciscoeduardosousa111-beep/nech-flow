import React from 'react';
import { createPortal } from 'react-dom';
import { Bell } from 'lucide-react';
import { Modal } from '../ui/custom/Modal';

/**
 * Sino do topo. Ainda não existem notificações reais no sistema,
 * então o painel só avisa isso (nada de aviso inventado).
 * O painel é desenhado no <body> para não ficar preso ao cabeçalho fixo.
 */
export function NotificationsButton() {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Notificações"
        aria-haspopup="dialog"
        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <Modal isOpen onClose={() => setOpen(false)} title="Notificações">
            <p className="text-sm text-gray-600">
              Este espaço vai mostrar os avisos do sistema. Por enquanto, não há nenhum aviso para você.
            </p>
          </Modal>,
          document.body
        )}
    </>
  );
}

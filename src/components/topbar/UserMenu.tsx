import React from 'react';
import { ChevronDown, LogOut, Settings } from 'lucide-react';
import { initialsOf } from '../ui/Avatar';

interface UserMenuProps {
  name: string;
  email: string;
  /** Papel já traduzido (ex.: "Admin da Empresa"); null esconde a linha. */
  roleLabel: string | null;
  /** Sem esta função, o item "Minha conta" não aparece (ex.: SuperAdmin sem empresa aberta). */
  onAccount?: () => void;
  onLogout: () => void | Promise<void>;
}

const itemClass =
  'flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500';

/**
 * Menu do usuário (avatar com iniciais): "Minha conta" e "Sair".
 * Não há troca de perfil aqui (proibido por segurança).
 * O "Sair" chega pronto por parâmetro: este componente não conhece a sessão.
 */
export function UserMenu({ name, email, roleLabel, onAccount, onLogout }: UserMenuProps) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const displayName = name.trim() || email;

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="Menu do usuário"
        aria-haspopup="true"
        aria-expanded={open}
        className="flex cursor-pointer items-center gap-1.5 rounded-xl p-1 transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <span
          aria-hidden="true"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 font-display text-[11px] font-bold text-indigo-700"
        >
          {initialsOf(displayName)}
        </span>
        <ChevronDown className="h-3 w-3 text-gray-500" aria-hidden="true" />
      </button>

      {open && (
        <div
          aria-label="Opções da conta"
          className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-gray-200 bg-white p-2 shadow-xl"
        >
          <div className="border-b border-gray-100 px-3 pb-2 pt-1">
            <p className="truncate text-sm font-semibold text-gray-900">{displayName}</p>
            {name.trim() && <p className="truncate text-[11px] text-gray-500">{email}</p>}
            {roleLabel && <p className="mt-0.5 text-[11px] font-medium text-indigo-700">{roleLabel}</p>}
          </div>
          <div className="space-y-0.5 pt-2">
            {onAccount && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onAccount();
                }}
                className={`${itemClass} text-gray-700 hover:bg-gray-100`}
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                Minha conta
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                setOpen(false);
                await onLogout();
              }}
              className={`${itemClass} text-red-700 hover:bg-red-50`}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sair
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

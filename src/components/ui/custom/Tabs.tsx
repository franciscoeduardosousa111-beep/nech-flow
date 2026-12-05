import React from 'react';

export interface TabItem {
  id: string;
  label: string;
}

interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
  /** Rótulo acessível para a tablist (padrão: "Abas") */
  ariaLabel?: string;
  /** Adiciona margin-bottom: 25px (opcional) */
  withMarginBottom?: boolean;
}

/**
 * Tabs acessíveis no estilo do protótipo.
 * Container: flex gap-[27px], border-b, mb-[25px] opcional por prop.
 * Aba: sem fundo, min-h-[45px], pb-4, texto 11px (text-[11px]),
 * border-b-[3px] transparente, ativa com cor e borda indigo-700 (brand),
 * hover com cor mais escura.
 * role="tablist/tab", aria-selected, setas/Home/End.
 * aria-label do tablist vira prop opcional (padrão "Abas"), não fixo.
 */
export function Tabs({
  items,
  activeId,
  onChange,
  className = '',
  ariaLabel = 'Abas',
  withMarginBottom = false,
}: TabsProps) {
  const tabsRef = React.useRef<HTMLDivElement>(null);
  const tabButtonsRef = React.useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const tabs = tabButtonsRef.current.filter((btn): btn is HTMLButtonElement => btn !== null);
    let newIndex = index;

    switch (event.key) {
      case 'ArrowRight':
        event.preventDefault();
        newIndex = (index + 1) % tabs.length;
        break;
      case 'ArrowLeft':
        event.preventDefault();
        newIndex = (index - 1 + tabs.length) % tabs.length;
        break;
      case 'Home':
        event.preventDefault();
        newIndex = 0;
        break;
      case 'End':
        event.preventDefault();
        newIndex = tabs.length - 1;
        break;
      default:
        return;
    }

    tabs[newIndex]?.focus();
  };

  return (
    <div
      ref={tabsRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`flex gap-[27px] border-b border-gray-200 ${withMarginBottom ? 'mb-[25px]' : ''} ${className}`}
    >
      {items.map((item, index) => {
        const isActive = item.id === activeId;

        return (
          <button
            key={item.id}
            ref={(el) => (tabButtonsRef.current[index] = el)}
            role="tab"
            id={`tab-${item.id}`}
            aria-controls={`panel-${item.id}`}
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={`relative min-h-[45px] pb-4 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
              isActive
                ? 'text-indigo-700'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {item.label}
            <span
              className={`absolute bottom-0 left-0 right-0 h-[3px] transition-colors ${
                isActive ? 'bg-indigo-700' : 'bg-transparent'
              }`}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
}

interface TabPanelsProps {
  items: TabItem[];
  activeId: string;
  children: (item: TabItem) => React.ReactNode;
  className?: string;
}

/**
 * Painéis de conteúdo das tabs.
 * Cada painel tem role="tabpanel" e aria-labelledby apontando para a tab correspondente.
 */
export function TabPanels({ items, activeId, children, className = '' }: TabPanelsProps) {
  return (
    <div className={className}>
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`panel-${item.id}`}
          aria-labelledby={`tab-${item.id}`}
          hidden={item.id !== activeId}
          className={item.id === activeId ? 'mt-4' : 'hidden'}
        >
          {children(item)}
        </div>
      ))}
    </div>
  );
}
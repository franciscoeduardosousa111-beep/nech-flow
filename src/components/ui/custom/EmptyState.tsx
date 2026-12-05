import React from 'react';
import { FileText, Search, Inbox, Users, Package, Calendar, AlertCircle } from 'lucide-react';

export type EmptyStateIcon =
  | 'file-text'
  | 'search'
  | 'inbox'
  | 'users'
  | 'package'
  | 'calendar'
  | 'alert-circle'
  | 'none';

const ICON_COMPONENTS: Record<Exclude<EmptyStateIcon, 'none'>, React.ComponentType<{ className?: string }>> = {
  'file-text': FileText,
  search: Search,
  inbox: Inbox,
  users: Users,
  package: Package,
  calendar: Calendar,
  'alert-circle': AlertCircle,
};

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: EmptyStateIcon;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Estado vazio com ícone (lucide-react), título, descrição e ação opcional.
 * Título padrão se não informado.
 */
export function EmptyState({ title, description, icon = 'inbox', action, className = '' }: EmptyStateProps) {
  const IconComponent = icon !== 'none' ? ICON_COMPONENTS[icon] : null;

  return (
    <div className={`flex flex-col items-center justify-center gap-4 py-12 text-center ${className}`}>
      {IconComponent && (
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-400">
          <IconComponent className="h-8 w-8" aria-hidden="true" />
        </div>
      )}
      <div>
        <h3 className="font-display text-lg font-semibold text-gray-900">{title}</h3>
        {description && (
          <p className="mt-1 text-sm text-gray-500 max-w-sm">{description}</p>
        )}
      </div>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
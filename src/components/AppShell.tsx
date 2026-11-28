import React from 'react';
import {
  Sparkles,
  ChevronDown,
  Lock,
  Crown,
  Building2,
  MessageSquare,
  Users,
  Phone,
  ShieldCheck,
  CreditCard,
  Calendar,
  Settings,
  HelpCircle,
} from 'lucide-react';

interface AppShellProps {
  children: React.ReactNode;
  initialTab?: 'dashboard' | 'inbox' | 'widget' | 'leads' | 'ai' | 'integrations' | 'platform' | 'login';
}

export function AppShell({ children, initialTab = 'dashboard' }: AppShellProps) {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Brand/Logo */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold shadow-sm shadow-indigo-950/50">
                <span className="text-sm font-black tracking-wider">PM</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-semibold text-white text-base sm:text-lg tracking-tight font-display">
                    Nech Flow
                  </h1>
                  <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-600/20 text-indigo-300 border border-indigo-500/30">
                    <Sparkles className="w-2.5 h-2.5 text-indigo-400" /> Smart Business
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 sm:block">
                  Nech Flow · Modo Demonstrativo
                </p>
              </div>
            </div>

            {/* Right controls */}
            <div className="flex items-center gap-2">
              {/* Vertical selector */}
              <div className="relative">
                <select
                  className="appearance-none bg-slate-800 hover:bg-slate-700/90 border border-slate-700 text-xs text-white font-semibold rounded-lg py-1.5 pr-8 pl-3 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
                >
                  <option value="odontologia">Odontologia</option>
                  <option value="padaria">Padaria</option>
                  <option value="imobiliaria">Imobiliária</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Auth state - demo mode */}
              <button
                type="button"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-700 text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Entrar
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
}
import React from 'react';
import { ApiHealth, AppRoute, WorkspaceId } from '../types';
import { Bot, LayoutTemplate, PencilLine, Settings } from 'lucide-react';

interface NavigationProps {
  route: AppRoute;
  workspace: WorkspaceId;
  apiHealth: ApiHealth | null;
  onNavigate: (route: AppRoute) => void;
  onOpenSettings: () => void;
}

export const Navigation: React.FC<NavigationProps> = ({
  route,
  workspace,
  apiHealth,
  onNavigate,
  onOpenSettings,
}) => {
  const isApiLive = Boolean(apiHealth?.ok && apiHealth?.configured);

  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
      active
        ? 'bg-neutral-900 text-white border-neutral-900'
        : 'bg-white text-neutral-700 border-line hover:bg-subtle hover:text-neutral-900'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-line pt-safe">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-12 sm:h-14 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('compose')}
          className="cursor-pointer select-none flex-shrink-0"
        >
          <span className="font-semibold text-base sm:text-lg tracking-tight text-neutral-900 lowercase hover:opacity-80 transition-opacity">
            cold email max
          </span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 text-xs">
          <button
            type="button"
            onClick={() => onNavigate('compose')}
            className={tabClass(route === 'compose')}
            title="Cold Email Builder"
          >
            <PencilLine className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Compose</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('agents')}
            className={`${tabClass(route === 'agents')} font-mono`}
            title="JSON schema & extraction spec for AI agents"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>.agents</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('storage')}
            className={tabClass(route === 'storage')}
            title="Browse templates (/storage)"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Templates</span>
          </button>

          {workspace !== 'default' && (
            <span className="hidden md:inline-flex items-center px-2 py-1 rounded-md bg-subtle border border-line text-[11px] font-mono font-medium text-neutral-800">
              @{workspace}
            </span>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-line shadow-2xs hover:bg-subtle transition-colors"
            title="API connection status"
          >
            <span
              className={`w-2 h-2 rounded-full flex-shrink-0 ${
                isApiLive ? 'bg-emerald-500' : 'bg-neutral-300'
              }`}
            />
            <span className="hidden sm:inline text-[11px] font-mono font-medium text-neutral-700 whitespace-nowrap">
              {isApiLive ? 'Gemini Live' : 'Template'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="p-1.5 rounded-md border border-transparent text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};

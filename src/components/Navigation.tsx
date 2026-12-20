import React from 'react';
import { Page, ApiHealth, WorkspaceId } from '../types';
import { Send, LayoutTemplate, Clock, BookOpen, Settings } from 'lucide-react';

interface NavigationProps {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  draftsCount: number;
  apiHealth: ApiHealth | null;
  workspace: WorkspaceId;
}

export const Navigation: React.FC<NavigationProps> = ({
  currentPage,
  onNavigate,
  draftsCount,
  apiHealth,
  workspace,
}) => {
  const tabs: Array<{
    id: Page;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'compose', label: 'Compose', icon: Send },
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    {
      id: 'history',
      label: 'History',
      icon: Clock,
      badge: draftsCount > 0 ? draftsCount : undefined,
    },
    { id: 'guide', label: 'Guide', icon: BookOpen },
  ];

  const isApiLive = Boolean(apiHealth?.ok && apiHealth?.configured);

  return (
    <>
      {/* Top Header: SimpleDo-style clean minimal bar */}
      <header className="sticky top-0 z-40 bg-white border-b border-line pt-safe">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-12 sm:h-16 flex items-center justify-between gap-3">
          {/* Brand: lowercase text only, matching SimpleDo */}
          <div
            onClick={() => onNavigate('compose')}
            className="cursor-pointer select-none flex-shrink-0"
          >
            <span className="font-semibold text-base sm:text-lg tracking-tight text-neutral-900 lowercase hover:opacity-80 transition-opacity">
              cold email max
            </span>
          </div>

          {/* Desktop Navigation Pills */}
          <nav className="hidden sm:flex items-center p-1 bg-neutral-100 rounded-md border border-line">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = currentPage === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => onNavigate(tab.id)}
                  className={`relative flex items-center gap-2 px-3.5 py-1.5 text-xs rounded-md transition-all duration-150 select-none active:scale-95 ${
                    isActive
                      ? 'bg-white text-neutral-900 shadow-sm font-semibold'
                      : 'text-neutral-500 hover:text-neutral-900 hover:bg-white/50 font-normal'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isActive
                        ? 'text-neutral-900 stroke-[2.5]'
                        : 'text-neutral-500 stroke-[1.75]'
                    }`}
                  />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`ml-0.5 text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                        isActive
                          ? 'bg-neutral-200 text-neutral-900 font-bold'
                          : 'bg-neutral-200/70 text-neutral-600 font-medium'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Status & Settings */}
          <div className="flex items-center gap-2 text-xs">
            {workspace === 'lakshman' && (
              <span className="hidden sm:inline-flex items-center px-2 py-1 rounded-md bg-subtle border border-line text-[11px] font-mono font-medium text-neutral-800">
                @lakshman
              </span>
            )}
            <button
              onClick={() => onNavigate('settings')}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-line shadow-2xs hover:bg-subtle transition-colors"
              title="API connection status"
            >
              <span
                className={`w-2 h-2 rounded-full flex-shrink-0 ${
                  isApiLive ? 'bg-emerald-500' : 'bg-neutral-300'
                }`}
              />
              <span className="text-[11px] font-mono font-medium text-neutral-700 whitespace-nowrap">
                {isApiLive ? 'API Live' : 'Template Mode'}
              </span>
            </button>
            <button
              onClick={() => onNavigate('settings')}
              className={`p-1.5 rounded-md border transition-colors ${
                currentPage === 'settings'
                  ? 'border-line bg-neutral-100 text-neutral-900'
                  : 'border-transparent text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100'
              }`}
              title="Settings"
              aria-label="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-line px-3 py-1.5 pb-safe shadow-modal">
        <div className="grid grid-cols-4 gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentPage === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onNavigate(tab.id)}
                className={`flex flex-col items-center justify-center py-1.5 px-2 rounded-xl transition-all relative active:scale-95 ${
                  isActive
                    ? 'text-neutral-900 font-semibold bg-neutral-100/70'
                    : 'text-neutral-500 hover:text-neutral-900 font-normal'
                }`}
              >
                <div className="relative">
                  <Icon
                    className={`w-5 h-5 ${
                      isActive ? 'stroke-[2.5]' : 'stroke-[1.75]'
                    }`}
                  />
                  {tab.badge !== undefined && (
                    <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-neutral-900 text-white text-[9px] font-mono font-bold flex items-center justify-center">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] tracking-tight mt-1 transition-all ${
                    isActive
                      ? 'font-semibold text-neutral-900'
                      : 'font-normal text-neutral-500'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};

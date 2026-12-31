import React from 'react';
import {
  Bookmark,
  Columns2,
  History,
  Layers,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { DashboardTab, KeywordPreset } from '../types';
import { KEYWORD_PRESETS } from '../utils/nameGenerator';
import { AppIconMark } from './AppIconMark';

interface SidebarProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  shortlistCount: number;
  compareCount: number;
  historyCount: number;
  onApplyPreset: (preset: KeywordPreset) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  shortlistCount,
  compareCount,
  historyCount,
  onApplyPreset,
  isDark,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
}) => {
  const navItems: Array<{
    id: DashboardTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    { id: 'generator', label: 'Generator', icon: <Layers className="h-4 w-4" /> },
    {
      id: 'shortlist',
      label: 'Shortlist',
      icon: <Bookmark className="h-4 w-4" />,
      count: shortlistCount,
    },
    {
      id: 'compare',
      label: 'Compare',
      icon: <Columns2 className="h-4 w-4" />,
      count: compareCount,
    },
    {
      id: 'history',
      label: 'History',
      icon: <History className="h-4 w-4" />,
      count: historyCount,
    },
  ];

  const handleNav = (tab: DashboardTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-[#0f131b] border-r border-slate-200 dark:border-slate-800/80">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => handleNav('generator')}
          className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          <AppIconMark variant={0} size={26} />
          <span className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            Depthmark
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-7" aria-label="Primary navigation">
        <div>
          <p className="px-2.5 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Workspace
          </p>
          <div className="space-y-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? 'bg-slate-100 text-slate-900 dark:bg-slate-800/90 dark:text-white'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`font-mono-tabular text-xs ${
                        isActive
                          ? 'text-slate-700 dark:text-slate-200'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Starter Presets */}
        <div>
          <p className="px-2.5 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Starter Themes
          </p>
          <div className="space-y-1">
            {KEYWORD_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onApplyPreset(preset);
                  onCloseMobile();
                }}
                className="w-full text-left rounded-lg px-2.5 py-2 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <div className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                  {preset.label}
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                  {preset.keywords.join(' · ')}
                </div>
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Bottom Theme Toggle */}
      <div className="p-3 border-t border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <span className="flex items-center gap-2.5 whitespace-nowrap">
            {isDark ? <Sun className="h-4 w-4 text-slate-400" /> : <Moon className="h-4 w-4 text-slate-400" />}
            <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
          </span>
          <span className="text-xs text-slate-400 dark:text-slate-500">
            {isDark ? 'On' : 'Off'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-60">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-64 max-w-[82vw] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};

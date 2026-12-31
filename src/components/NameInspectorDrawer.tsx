import React, { useEffect, useState } from 'react';
import { Bookmark, Check, Columns2, Copy, Globe, X } from 'lucide-react';
import { NameIdea, SavedNameItem } from '../types';
import { AppIconMark } from './AppIconMark';

interface NameInspectorDrawerProps {
  item: NameIdea | null;
  savedEntry?: SavedNameItem;
  isCompared: boolean;
  onClose: () => void;
  onToggleSave: (item: NameIdea) => void;
  onToggleCompare: (item: NameIdea) => void;
  onUpdateSavedMeta: (slug: string, patch: { note?: string; customTagline?: string }) => void;
  onCopy: (text: string, id: string) => void;
  copiedId: string | null;
}

export const NameInspectorDrawer: React.FC<NameInspectorDrawerProps> = ({
  item,
  savedEntry,
  isCompared,
  onClose,
  onToggleSave,
  onToggleCompare,
  onUpdateSavedMeta,
  onCopy,
  copiedId,
}) => {
  const [selectedTagline, setSelectedTagline] = useState('');
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    if (!item) return;
    setSelectedTagline(savedEntry?.customTagline || item.tagline);
    setNoteDraft(savedEntry?.note || '');
  }, [item, savedEntry?.customTagline, savedEntry?.note]);

  useEffect(() => {
    if (!item) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [item, onClose]);

  if (!item) return null;

  const isSaved = Boolean(savedEntry);
  const allTaglines = Array.from(new Set([item.tagline, ...item.altTaglines]));
  const activeTagline = selectedTagline || item.tagline;

  const handleSelectTagline = (tpl: string) => {
    setSelectedTagline(tpl);
    if (isSaved) {
      onUpdateSavedMeta(item.slug, { customTagline: tpl });
    }
  };

  const handleNoteChange = (val: string) => {
    setNoteDraft(val);
    if (isSaved) {
      onUpdateSavedMeta(item.slug, { note: val });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Preview ${item.name}`}>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer panel */}
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white dark:bg-[#0f131b] border-l border-slate-200 dark:border-slate-800 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-6 py-5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span>{item.style}</span>
              <span aria-hidden="true">·</span>
              <span>{item.pattern}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{item.length} chars</span>
            </div>
            <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-white truncate">
              {item.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview drawer"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Live Wordmark & App Icon Mockups */}
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
              Wordmark & Icon Preview
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Light header specimen */}
              <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AppIconMark variant={item.iconVariant} size={28} />
                  <span className="font-display text-xl font-semibold tracking-tight text-slate-900 truncate">
                    {item.name}
                  </span>
                </div>
                <span className="text-xs text-slate-400 shrink-0">Light</span>
              </div>

              {/* App icon square tile */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-4 flex flex-col items-center justify-center gap-1.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs">
                  <AppIconMark variant={item.iconVariant} size={28} />
                </div>
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate max-w-full">
                  {item.name}
                </span>
              </div>

              {/* Dark splash specimen */}
              <div className="sm:col-span-3 rounded-xl border border-slate-800 bg-[#0b0e14] p-5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <AppIconMark variant={item.iconVariant} size={24} darkSurface monochrome />
                    <span className="font-display text-xl font-semibold tracking-tight text-white truncate">
                      {item.name}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400 truncate">
                    {activeTagline}
                  </p>
                </div>
                <span className="text-xs text-slate-500 shrink-0">Dark</span>
              </div>
            </div>
          </div>

          {/* Breakdown metadata grid */}
          <div className="border-t border-slate-200/80 dark:border-slate-800/80 pt-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
              Word Breakdown
            </p>
            <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Origin</dt>
                <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                  {item.etymology}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Cadence</dt>
                <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                  {item.pronunciation}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Length</dt>
                <dd className="mt-0.5 font-mono-tabular font-medium text-slate-900 dark:text-slate-100">
                  {item.length} characters
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Syllables</dt>
                <dd className="mt-0.5 font-mono-tabular font-medium text-slate-900 dark:text-slate-100">
                  {item.syllables}
                </dd>
              </div>
            </dl>
          </div>

          {/* Taglines selector */}
          <div className="border-t border-slate-200/80 dark:border-slate-800/80 pt-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
              Tagline Options
            </p>
            <div className="space-y-2">
              {allTaglines.map((tpl, idx) => {
                const isSelected = activeTagline === tpl;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectTagline(tpl)}
                    className={`w-full text-left rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                      isSelected
                        ? 'border-blue-600/50 bg-blue-50/70 text-slate-900 dark:border-blue-500/50 dark:bg-blue-950/35 dark:text-slate-100'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {tpl}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Domain & handle variations */}
          <div className="border-t border-slate-200/80 dark:border-slate-800/80 pt-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
              Suggested Domains & Handle
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mb-3">
              Suggestions are formatted slugs to check with your preferred registrar.
            </p>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
              {[...item.domains, item.handle].map((entry) => {
                const copyKey = `drawer-${item.slug}-${entry}`;
                const copied = copiedId === copyKey;
                return (
                  <div
                    key={entry}
                    className="flex items-center justify-between px-3.5 py-2.5 bg-white dark:bg-[#111622] hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 font-mono-tabular text-xs text-slate-800 dark:text-slate-200 truncate">
                      <Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      {entry}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCopy(entry, copyKey)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors shrink-0"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-700 dark:text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Notes (only editable when shortlisted) */}
          <div className="border-t border-slate-200/80 dark:border-slate-800/80 pt-5">
            <label
              htmlFor="drawer-note-input"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2"
            >
              Personal Notes
            </label>
            <textarea
              id="drawer-note-input"
              rows={3}
              value={noteDraft}
              onChange={(e) => handleNoteChange(e.target.value)}
              disabled={!isSaved}
              placeholder={
                isSaved
                  ? 'Add feedback from teammates, trademark reminders, or positioning notes...'
                  : 'Save this name to your shortlist to attach notes.'
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0b0e14] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 disabled:opacity-60 disabled:cursor-not-allowed"
            />
          </div>
        </div>

        {/* Footer actions */}
        <div className="border-t border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50 dark:bg-[#0b0e14]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleSave(item)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                isSaved
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
              <span>{isSaved ? 'Shortlisted' : 'Save to Shortlist'}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleCompare(item)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium border transition-colors whitespace-nowrap ${
                isCompared
                  ? 'border-blue-600/40 bg-blue-50 text-blue-700 dark:border-blue-500/40 dark:bg-blue-950/50 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span>{isCompared ? 'In Compare' : 'Compare'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onCopy(`${item.name} — ${activeTagline}`, `drawer-pair-${item.id}`)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {copiedId === `drawer-pair-${item.id}` ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy pair</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

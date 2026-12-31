import React, { useMemo, useState } from 'react';
import {
  Check,
  Columns2,
  Copy,
  Download,
  Eye,
  FileText,
  Trash2,
} from 'lucide-react';
import { NameIdea, NameStyle, SavedNameItem } from '../types';
import {
  exportNamesToCSV,
  exportNamesToMarkdown,
  triggerFileDownload,
} from '../utils/nameGenerator';
import { AppIconMark } from './AppIconMark';

interface ShortlistViewProps {
  items: SavedNameItem[];
  compareSlugs: Set<string>;
  onRemove: (slug: string) => void;
  onClearAll: () => void;
  onUpdateMeta: (slug: string, patch: { note?: string; customTagline?: string }) => void;
  onToggleCompare: (item: NameIdea) => void;
  onInspect: (item: NameIdea) => void;
  onCopy: (text: string, id: string) => void;
  copiedId: string | null;
  onGoToGenerator: () => void;
}

const STYLE_FILTERS: NameStyle[] = ['All', 'Modern', 'Technical', 'Editorial', 'Playful', 'Short'];

export const ShortlistView: React.FC<ShortlistViewProps> = ({
  items,
  compareSlugs,
  onRemove,
  onClearAll,
  onUpdateMeta,
  onToggleCompare,
  onInspect,
  onCopy,
  copiedId,
  onGoToGenerator,
}) => {
  const [styleFilter, setStyleFilter] = useState<NameStyle>('All');
  const [confirmClear, setConfirmClear] = useState(false);

  const visibleItems = useMemo(() => {
    if (styleFilter === 'All') return items;
    return items.filter((item) => item.style === styleFilter);
  }, [items, styleFilter]);

  const handleExportCsv = () => {
    const csv = exportNamesToCSV(visibleItems);
    triggerFileDownload(csv, 'parallax-shortlist.csv', 'text/csv;charset=utf-8;');
  };

  const handleExportMd = () => {
    const md = exportNamesToMarkdown(visibleItems);
    triggerFileDownload(md, 'parallax-shortlist.md', 'text/markdown;charset=utf-8;');
  };

  const handleCopyAll = () => {
    const text = visibleItems
      .map((i) => `${i.name} — ${i.customTagline || i.tagline}`)
      .join('\n');
    onCopy(text, 'shortlist-all');
  };

  if (items.length === 0) {
    return (
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] px-6 py-16 text-center">
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Your shortlist is empty
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Bookmark promising candidates in the Generator to collect notes, compare wordmarks side-by-side, and export your final list.
        </p>
        <button
          type="button"
          onClick={onGoToGenerator}
          className="mt-6 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
        >
          Open Generator
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-5" aria-label="Saved shortlist">
      {/* Header & bulk actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Shortlist
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            {items.length} saved {items.length === 1 ? 'name' : 'names'} stored locally in your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {copiedId === 'shortlist-all' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Copied list</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy all</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleExportMd}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Markdown</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 transition-colors whitespace-nowrap"
            >
              Clear all
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 pl-2">
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-700 transition-colors"
              >
                Confirm clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Style filter bar */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0f131b] border border-slate-200/70 dark:border-slate-800 w-fit">
        {STYLE_FILTERS.map((style) => {
          const active = styleFilter === style;
          return (
            <button
              key={style}
              type="button"
              onClick={() => setStyleFilter(style)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {style}
            </button>
          );
        })}
      </div>

      {/* Saved entries */}
      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] px-6 py-10 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No shortlisted names match the <span className="font-medium text-slate-900 dark:text-slate-100">{styleFilter}</span> style.
          </p>
          <button
            type="button"
            onClick={() => setStyleFilter('All')}
            className="mt-3 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Show all saved names
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
          {visibleItems.map((item) => {
            const isCompared = compareSlugs.has(item.slug);
            return (
              <div
                key={item.slug}
                className="p-5 flex flex-col lg:flex-row lg:items-center gap-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/25 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5">
                    <AppIconMark variant={item.iconVariant} size={22} className="shrink-0" />
                    <button
                      type="button"
                      onClick={() => onInspect(item)}
                      className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors truncate"
                    >
                      {item.name}
                    </button>
                    <span className="text-xs text-slate-400 dark:text-slate-500 hidden sm:inline">
                      {item.style} · {item.pattern} ·{' '}
                      <span className="tabular-nums">{item.length} chars</span>
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {item.customTagline || item.tagline}
                  </p>
                  <div className="mt-1.5 font-mono-tabular text-xs text-slate-400 dark:text-slate-500">
                    {item.domains[0]} · {item.handle}
                  </div>
                </div>

                {/* Inline note editor */}
                <div className="w-full lg:w-64 shrink-0">
                  <input
                    type="text"
                    value={item.note}
                    onChange={(e) => onUpdateMeta(item.slug, { note: e.target.value })}
                    placeholder="Add a note..."
                    aria-label={`Notes for ${item.name}`}
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0b0e14] px-3 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>

                {/* Row actions */}
                <div className="flex items-center justify-end gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onInspect(item)}
                    aria-label={`Preview ${item.name}`}
                    title="Preview"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleCompare(item)}
                    aria-label={`Compare ${item.name}`}
                    title={isCompared ? 'In comparison' : 'Add to compare'}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                      isCompared
                        ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <Columns2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(item.slug)}
                    aria-label={`Remove ${item.name} from shortlist`}
                    title="Remove"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

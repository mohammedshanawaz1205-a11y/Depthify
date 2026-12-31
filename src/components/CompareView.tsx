import React, { useState } from 'react';
import { Bookmark, Check, Copy, X } from 'lucide-react';
import { NameIdea } from '../types';
import { AppIconMark } from './AppIconMark';

interface CompareViewProps {
  items: NameIdea[];
  savedSlugs: Set<string>;
  onRemove: (slug: string) => void;
  onClearAll: () => void;
  onToggleSave: (item: NameIdea) => void;
  onCopy: (text: string, id: string) => void;
  copiedId: string | null;
  onGoToGenerator: () => void;
}

type SpecimenSurface = 'light' | 'dark' | 'monochrome';

export const CompareView: React.FC<CompareViewProps> = ({
  items,
  savedSlugs,
  onRemove,
  onClearAll,
  onToggleSave,
  onCopy,
  copiedId,
  onGoToGenerator,
}) => {
  const [surface, setSurface] = useState<SpecimenSurface>('light');

  if (items.length === 0) {
    return (
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] px-6 py-16 text-center">
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Compare top contenders
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Select up to 4 names from the Generator or Shortlist using the compare icon to evaluate their look, rhythm, and domain fit side-by-side.
        </p>
        <button
          type="button"
          onClick={onGoToGenerator}
          className="mt-6 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
        >
          Pick names to compare
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-6" aria-label="Compare names side by side">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Compare Names
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            Inspecting {items.length} of 4 slots across synchronized wordmark previews.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0f131b] border border-slate-200/70 dark:border-slate-800">
            {(['light', 'dark', 'monochrome'] as SpecimenSurface[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSurface(mode)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  surface === mode
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClearAll}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white whitespace-nowrap"
          >
            Clear board
          </button>
        </div>
      </div>

      {/* Synchronized specimen cards */}
      <div className={`grid grid-cols-1 md:grid-cols-2 ${items.length >= 3 ? 'xl:grid-cols-4' : 'xl:grid-cols-2'} gap-4`}>
        {items.map((item) => {
          const isSaved = savedSlugs.has(item.slug);
          const isCopied = copiedId === `cmp-${item.slug}`;

          const cardTheme =
            surface === 'dark'
              ? 'bg-[#0b0e14] border-slate-800 text-white'
              : 'bg-white border-slate-200 text-slate-900';

          return (
            <div
              key={item.slug}
              className={`rounded-xl border p-6 flex flex-col justify-between min-h-[210px] transition-colors ${cardTheme}`}
            >
              <div className="flex items-start justify-between gap-2">
                <AppIconMark
                  variant={item.iconVariant}
                  size={34}
                  darkSurface={surface === 'dark'}
                  monochrome={surface === 'monochrome'}
                />
                <button
                  type="button"
                  onClick={() => onRemove(item.slug)}
                  aria-label={`Remove ${item.name} from comparison`}
                  className={`rounded-md p-1 transition-colors ${
                    surface === 'dark'
                      ? 'text-slate-500 hover:bg-slate-800 hover:text-slate-200'
                      : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                  }`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="my-5">
                <h2 className="font-display text-3xl font-semibold tracking-tight truncate">
                  {item.name}
                </h2>
                <p
                  className={`mt-1.5 text-sm leading-snug ${
                    surface === 'dark' ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  {item.tagline}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onToggleSave(item)}
                  className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                    isSaved
                      ? surface === 'dark'
                        ? 'text-blue-400'
                        : 'text-blue-600'
                      : surface === 'dark'
                      ? 'text-slate-400 hover:text-white'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                  <span>{isSaved ? 'Saved' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onCopy(item.name, `cmp-${item.slug}`)}
                  className={`inline-flex items-center gap-1 text-xs font-medium transition-colors ${
                    surface === 'dark'
                      ? 'text-slate-400 hover:text-white'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Attribute comparison matrix */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d111a]">
                <th className="py-3 pl-5 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400 w-40">
                  Attribute
                </th>
                {items.map((item) => (
                  <th
                    key={item.slug}
                    className="py-3 px-4 font-display text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap"
                  >
                    {item.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
              <tr>
                <td className="py-3 pl-5 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Style
                </td>
                {items.map((i) => (
                  <td key={i.slug} className="py-3 px-4 text-slate-700 dark:text-slate-200">
                    {i.style}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pl-5 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Pattern
                </td>
                {items.map((i) => (
                  <td key={i.slug} className="py-3 px-4 text-slate-700 dark:text-slate-200">
                    {i.pattern}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pl-5 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Length
                </td>
                {items.map((i) => (
                  <td key={i.slug} className="py-3 px-4 font-mono-tabular text-slate-700 dark:text-slate-200">
                    {i.length} chars
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pl-5 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Syllables
                </td>
                {items.map((i) => (
                  <td key={i.slug} className="py-3 px-4 font-mono-tabular text-slate-700 dark:text-slate-200">
                    {i.syllables}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pl-5 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Pronunciation
                </td>
                {items.map((i) => (
                  <td key={i.slug} className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                    {i.pronunciation}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pl-5 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Origin
                </td>
                {items.map((i) => (
                  <td key={i.slug} className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                    {i.etymology}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pl-5 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Domain Slug
                </td>
                {items.map((i) => (
                  <td key={i.slug} className="py-3 px-4 font-mono-tabular text-xs text-slate-700 dark:text-slate-200">
                    {i.domains[0]}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pl-5 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Social Handle
                </td>
                {items.map((i) => (
                  <td key={i.slug} className="py-3 px-4 font-mono-tabular text-xs text-slate-600 dark:text-slate-300">
                    {i.handle}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

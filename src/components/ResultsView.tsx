import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Columns2,
  Copy,
  Eye,
  LayoutGrid,
  List,
  Search,
} from 'lucide-react';
import { NameIdea, ResultsViewMode, SortOption } from '../types';
import { AppIconMark } from './AppIconMark';

interface ResultsViewProps {
  items: NameIdea[];
  isGenerating: boolean;
  savedIds: Set<string>;
  compareSlugs: Set<string>;
  viewMode: ResultsViewMode;
  onChangeViewMode: (mode: ResultsViewMode) => void;
  onToggleSave: (item: NameIdea) => void;
  onToggleCompare: (item: NameIdea) => void;
  onInspect: (item: NameIdea) => void;
  onCopy: (text: string, id: string) => void;
  copiedId: string | null;
  onGenerateMore: () => void;
}

export const ResultsView: React.FC<ResultsViewProps> = ({
  items,
  isGenerating,
  savedIds,
  compareSlugs,
  viewMode,
  onChangeViewMode,
  onToggleSave,
  onToggleCompare,
  onInspect,
  onCopy,
  copiedId,
  onGenerateMore,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('relevance');

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? items.filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            item.tagline.toLowerCase().includes(q) ||
            item.style.toLowerCase().includes(q) ||
            item.pattern.toLowerCase().includes(q) ||
            item.etymology.toLowerCase().includes(q)
        )
      : items;

    const sorted = [...list];
    if (sortBy === 'shortest') {
      sorted.sort((a, b) => a.length - b.length || a.name.localeCompare(b.name));
    } else if (sortBy === 'alphabetical') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'syllables') {
      sorted.sort((a, b) => a.syllables - b.syllables || a.length - b.length);
    } else {
      sorted.sort((a, b) => b.relevanceRank - a.relevanceRank);
    }
    return sorted;
  }, [items, searchQuery, sortBy]);

  const stats = useMemo(() => {
    if (filteredItems.length === 0) {
      return { avgLength: '0.0', savedInView: 0 };
    }
    const totalLen = filteredItems.reduce((sum, i) => sum + i.length, 0);
    const savedInView = filteredItems.filter((i) => savedIds.has(i.slug)).length;
    return {
      avgLength: (totalLen / filteredItems.length).toFixed(1),
      savedInView,
    };
  }, [filteredItems, savedIds]);

  return (
    <section aria-label="Generated name ideas" className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Quiet unboxed summary metadata */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
            {filteredItems.length} names
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{stats.savedInView} shortlisted</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">Avg {stats.avgLength} chars</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Search filter */}
          <div className="relative flex-1 sm:flex-none sm:w-52">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter results..."
              aria-label="Filter generated names"
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          {/* Sort select */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort generated names"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
          >
            <option value="relevance">Sort: Relevance</option>
            <option value="shortest">Sort: Shortest</option>
            <option value="syllables">Sort: Syllables</option>
            <option value="alphabetical">Sort: A to Z</option>
          </select>

          {/* View switcher */}
          <div
            role="group"
            aria-label="Results view mode"
            className="inline-flex h-9 items-center rounded-lg bg-slate-100 dark:bg-[#0b0e14] p-0.5 border border-slate-200/70 dark:border-slate-800"
          >
            <button
              type="button"
              onClick={() => onChangeViewMode('cards')}
              aria-label="Card grid view"
              aria-pressed={viewMode === 'cards'}
              className={`inline-flex h-full items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'cards'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cards</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('table')}
              aria-label="Table list view"
              aria-pressed={viewMode === 'table'}
              className={`inline-flex h-full items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Table</span>
            </button>
          </div>
        </div>
      </div>

      {/* Loading skeleton */}
      {isGenerating ? (
        viewMode === 'cards' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[172px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 animate-pulse"
              >
                <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="mt-3 h-7 w-40 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="mt-3 h-4 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
                <div className="mt-6 h-4 w-32 rounded bg-slate-100 dark:bg-slate-800/70" />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="h-11 border-b last:border-b-0 border-slate-100 dark:border-slate-800/70 px-4 flex items-center gap-4 animate-pulse"
              >
                <div className="h-4 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-20 rounded bg-slate-100 dark:bg-slate-800/70" />
                <div className="h-4 flex-1 rounded bg-slate-100 dark:bg-slate-800/70" />
              </div>
            ))}
          </div>
        )
      ) : filteredItems.length === 0 ? (
        /* Empty state */
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] px-6 py-14 text-center">
          <p className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            No matching names found
          </p>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {searchQuery
              ? 'Try clearing your filter text or generate a fresh batch of ideas.'
              : 'Increase the maximum character length or add another keyword to widen the generator.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-2.5">
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Clear filter
              </button>
            )}
            <button
              type="button"
              onClick={onGenerateMore}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
            >
              Generate fresh batch
            </button>
          </div>
        </div>
      ) : viewMode === 'cards' ? (
        /* Clean flat cards grid */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const isSaved = savedIds.has(item.slug);
            const isCompared = compareSlugs.has(item.slug);
            const isCopied = copiedId === item.id;

            return (
              <article
                key={item.id}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div>
                  {/* Quiet unboxed metadata line */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      <span>{item.style}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.pattern}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.length} chars</span>
                    </div>
                    <AppIconMark
                      variant={item.iconVariant}
                      size={22}
                      className="shrink-0 opacity-85 group-hover:opacity-100 transition-opacity"
                    />
                  </div>

                  {/* Primary generated name */}
                  <button
                    type="button"
                    onClick={() => onInspect(item)}
                    className="mt-2.5 text-left block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                  >
                    <h2 className="font-display text-[22px] leading-tight font-semibold tracking-tight text-slate-900 dark:text-slate-50 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                      {item.name}
                    </h2>
                  </button>

                  {/* Concise tagline */}
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {item.tagline}
                  </p>

                  {/* Etymology / domain hint */}
                  <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400 truncate">
                      {item.domains[0]}
                    </span>
                    <span className="text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                      {item.syllables} {item.syllables === 1 ? 'syllable' : 'syllables'}
                    </span>
                  </div>
                </div>

                {/* Hairline action row */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onCopy(item.name, item.id)}
                      className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
                    >
                      {isCopied ? (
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
                    <button
                      type="button"
                      onClick={() => onInspect(item)}
                      className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Preview</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleCompare(item)}
                      aria-label={
                        isCompared
                          ? `Remove ${item.name} from compare`
                          : `Add ${item.name} to compare`
                      }
                      aria-pressed={isCompared}
                      title={isCompared ? 'In comparison' : 'Compare'}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                        isCompared
                          ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                          : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <Columns2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSave(item)}
                      aria-label={
                        isSaved
                          ? `Remove ${item.name} from shortlist`
                          : `Save ${item.name} to shortlist`
                      }
                      aria-pressed={isSaved}
                      title={isSaved ? 'Saved' : 'Save to shortlist'}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                        isSaved
                          ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                          : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* High-density SaaS data table view */
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d111a]">
                  <th className="py-2.5 pl-4 pr-3 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    Name
                  </th>
                  <th className="py-2.5 px-3 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    Style
                  </th>
                  <th className="py-2.5 px-3 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    Pattern
                  </th>
                  <th className="py-2.5 px-3 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap hidden md:table-cell">
                    Origin
                  </th>
                  <th className="py-2.5 px-3 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap text-right">
                    Syllables
                  </th>
                  <th className="py-2.5 px-3 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap text-right">
                    Chars
                  </th>
                  <th className="py-2.5 px-3 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap hidden lg:table-cell">
                    Domain
                  </th>
                  <th className="py-2.5 pl-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredItems.map((item) => {
                  const isSaved = savedIds.has(item.slug);
                  const isCompared = compareSlugs.has(item.slug);
                  const isCopied = copiedId === item.id;

                  return (
                    <tr
                      key={item.id}
                      className="h-11 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2 pl-4 pr-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onInspect(item)}
                          className="inline-flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                        >
                          <AppIconMark variant={item.iconVariant} size={18} />
                          <span>{item.name}</span>
                        </button>
                      </td>
                      <td className="py-2 px-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {item.style}
                      </td>
                      <td className="py-2 px-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {item.pattern}
                      </td>
                      <td className="py-2 px-3 text-xs text-slate-500 dark:text-slate-400 hidden md:table-cell max-w-[220px] truncate">
                        {item.etymology}
                      </td>
                      <td className="py-2 px-3 text-xs font-mono-tabular text-slate-700 dark:text-slate-300 text-right whitespace-nowrap">
                        {item.syllables}
                      </td>
                      <td className="py-2 px-3 text-xs font-mono-tabular text-slate-700 dark:text-slate-300 text-right whitespace-nowrap">
                        {item.length}
                      </td>
                      <td className="py-2 px-3 text-xs font-mono-tabular text-slate-500 dark:text-slate-400 hidden lg:table-cell whitespace-nowrap">
                        {item.domains[0]}
                      </td>
                      <td className="py-2 pl-3 pr-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onCopy(item.name, item.id)}
                            aria-label={`Copy ${item.name}`}
                            title={isCopied ? 'Copied' : 'Copy'}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleCompare(item)}
                            aria-label={`Toggle compare for ${item.name}`}
                            title="Compare"
                            className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                              isCompared
                                ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                            }`}
                          >
                            <Columns2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleSave(item)}
                            aria-label={`Toggle shortlist for ${item.name}`}
                            title={isSaved ? 'Saved' : 'Save'}
                            className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                              isSaved
                                ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                            }`}
                          >
                            <Bookmark
                              className="h-3.5 w-3.5"
                              fill={isSaved ? 'currentColor' : 'none'}
                            />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};

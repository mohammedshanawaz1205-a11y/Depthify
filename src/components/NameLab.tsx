import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Columns2,
  Download,
  History,
  Layers,
} from 'lucide-react';
import {
  DashboardTab,
  GenerationSession,
  GeneratorConfig,
  KeywordPreset,
  NameIdea,
  ResultsViewMode,
  SavedNameItem,
} from '../types';
import {
  KEYWORD_PRESETS,
  exportNamesToCSV,
  generateNameBatch,
  triggerFileDownload,
} from '../utils/nameGenerator';
import { KeywordStudio } from './KeywordStudio';
import { ResultsView } from './ResultsView';
import { NameInspectorDrawer } from './NameInspectorDrawer';
import { ShortlistView } from './ShortlistView';
import { CompareView } from './CompareView';
import { HistoryView } from './HistoryView';

interface NameLabProps {
  onNotify: (message: string) => void;
}

const STORAGE_KEYS = {
  shortlist: 'depthmark_shortlist_v1',
  history: 'depthmark_history_v1',
  viewMode: 'depthmark_view_mode_v1',
};

const DEFAULT_CONFIG: GeneratorConfig = {
  keywords: ['depth', 'relief', 'layer'],
  style: 'All',
  patterns: ['Blend', 'Compound', 'Affix', 'Coined'],
  maxLength: 12,
  batchSize: 24,
  includeNumbers: false,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const NameLab: React.FC<NameLabProps> = ({ onNotify }) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('generator');
  const [viewMode, setViewMode] = useState<ResultsViewMode>(() =>
    readStorage<ResultsViewMode>(STORAGE_KEYS.viewMode, 'cards')
  );
  const [config, setConfig] = useState<GeneratorConfig>(DEFAULT_CONFIG);
  const [results, setResults] = useState<NameIdea[]>(() =>
    generateNameBatch(DEFAULT_CONFIG, 20261230)
  );
  const [isGenerating, setIsGenerating] = useState(false);

  const [shortlist, setShortlist] = useState<SavedNameItem[]>(() =>
    readStorage<SavedNameItem[]>(STORAGE_KEYS.shortlist, [])
  );
  const [compareItems, setCompareItems] = useState<NameIdea[]>([]);
  const [history, setHistory] = useState<GenerationSession[]>(() =>
    readStorage<GenerationSession[]>(STORAGE_KEYS.history, [])
  );

  const [inspectedItem, setInspectedItem] = useState<NameIdea | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyTimerRef = useRef<number | null>(null);
  const genTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.shortlist, JSON.stringify(shortlist));
    } catch {
      // ignore storage errors
    }
  }, [shortlist]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
    } catch {
      // ignore storage errors
    }
  }, [history]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.viewMode, JSON.stringify(viewMode));
    } catch {
      // ignore storage errors
    }
  }, [viewMode]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      if (genTimerRef.current) window.clearTimeout(genTimerRef.current);
    };
  }, []);

  const savedSlugs = useMemo(
    () => new Set(shortlist.map((item) => item.slug)),
    [shortlist]
  );

  const compareSlugs = useMemo(
    () => new Set(compareItems.map((item) => item.slug)),
    [compareItems]
  );

  const savedLookup = useMemo(() => {
    const map = new Map<string, SavedNameItem>();
    for (const item of shortlist) map.set(item.slug, item);
    return map;
  }, [shortlist]);

  const runGeneration = useCallback(
    (nextConfig: GeneratorConfig, recordHistory = true) => {
      setIsGenerating(true);
      if (genTimerRef.current) window.clearTimeout(genTimerRef.current);

      const seed = Math.floor(Math.random() * 1_000_000_000) + Date.now();
      genTimerRef.current = window.setTimeout(() => {
        const batch = generateNameBatch(nextConfig, seed);
        setResults(batch);
        setIsGenerating(false);

        if (recordHistory && batch.length > 0) {
          const session: GenerationSession = {
            id: `sess-${seed}`,
            keywords: [...nextConfig.keywords],
            style: nextConfig.style,
            patterns: [...nextConfig.patterns],
            maxLength: nextConfig.maxLength,
            count: batch.length,
            sampleNames: batch.slice(0, 4).map((b) => b.name),
            createdAt: Date.now(),
            results: batch,
          };
          setHistory((prev) => [session, ...prev].slice(0, 20));
        }
      }, 160);
    },
    []
  );

  const handleGenerate = () => runGeneration(config, true);

  const handleReset = () => {
    setConfig(DEFAULT_CONFIG);
    runGeneration(DEFAULT_CONFIG, false);
    onNotify('Reset to default keywords and filters');
  };

  const handleApplyPreset = (preset: KeywordPreset) => {
    const nextConfig: GeneratorConfig = {
      ...config,
      keywords: [...preset.keywords],
      style: preset.recommendedStyle,
    };
    setConfig(nextConfig);
    setActiveTab('generator');
    runGeneration(nextConfig, true);
    onNotify(`Applied "${preset.label}" theme`);
  };

  const handleToggleSave = (item: NameIdea) => {
    setShortlist((prev) => {
      const exists = prev.some((s) => s.slug === item.slug);
      if (exists) {
        onNotify(`Removed ${item.name} from shortlist`);
        return prev.filter((s) => s.slug !== item.slug);
      }
      const saved: SavedNameItem = {
        ...item,
        savedAt: Date.now(),
        note: '',
      };
      onNotify(`Saved ${item.name} to shortlist`);
      return [saved, ...prev];
    });
  };

  const handleUpdateSavedMeta = (
    slug: string,
    patch: { note?: string; customTagline?: string }
  ) => {
    setShortlist((prev) =>
      prev.map((item) => (item.slug === slug ? { ...item, ...patch } : item))
    );
  };

  const handleToggleCompare = (item: NameIdea) => {
    setCompareItems((prev) => {
      const exists = prev.some((c) => c.slug === item.slug);
      if (exists) return prev.filter((c) => c.slug !== item.slug);
      if (prev.length >= 4) {
        onNotify('Compare board supports up to 4 names');
        return prev;
      }
      onNotify(`Added ${item.name} to compare (${prev.length + 1}/4)`);
      return [...prev, item];
    });
  };

  const handleRestoreSession = (session: GenerationSession) => {
    setConfig((prev) => ({
      ...prev,
      keywords: [...session.keywords],
      style: session.style,
      patterns: [...session.patterns],
      maxLength: session.maxLength,
    }));
    setResults(session.results);
    setActiveTab('generator');
    onNotify('Restored session results');
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(id);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleExportCSV = () => {
    const source = activeTab === 'shortlist' && shortlist.length > 0 ? shortlist : results;
    if (source.length === 0) {
      onNotify('Nothing to export yet');
      return;
    }
    const filename =
      activeTab === 'shortlist' && shortlist.length > 0
        ? 'parallax-shortlist.csv'
        : 'parallax-names.csv';
    triggerFileDownload(exportNamesToCSV(source), filename, 'text/csv;charset=utf-8;');
    onNotify(`Exported ${source.length} names to CSV`);
  };

  const tabs: Array<{
    id: DashboardTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    { id: 'generator', label: 'Generator', icon: <Layers className="h-3.5 w-3.5" /> },
    {
      id: 'shortlist',
      label: 'Shortlist',
      icon: <Bookmark className="h-3.5 w-3.5" />,
      count: shortlist.length,
    },
    {
      id: 'compare',
      label: 'Compare',
      icon: <Columns2 className="h-3.5 w-3.5" />,
      count: compareItems.length,
    },
    {
      id: 'history',
      label: 'History',
      icon: <History className="h-3.5 w-3.5" />,
      count: history.length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar inside Name Lab */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div
          role="tablist"
          aria-label="Name Lab sections"
          className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0f131b] border border-slate-200/70 dark:border-slate-800 w-fit"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span className="font-mono-tabular text-[11px] text-slate-400 dark:text-slate-500 ml-0.5">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'generator' &&
            KEYWORD_PRESETS.slice(0, 3).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className="rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] hover:border-slate-300 dark:hover:border-slate-700 transition-colors whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Active tab content */}
      {activeTab === 'generator' && (
        <div className="space-y-6">
          <KeywordStudio
            config={config}
            onChangeConfig={setConfig}
            onGenerate={handleGenerate}
            onReset={handleReset}
            isGenerating={isGenerating}
          />
          <ResultsView
            items={results}
            isGenerating={isGenerating}
            savedIds={savedSlugs}
            compareSlugs={compareSlugs}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            onToggleSave={handleToggleSave}
            onToggleCompare={handleToggleCompare}
            onInspect={setInspectedItem}
            onCopy={handleCopy}
            copiedId={copiedId}
            onGenerateMore={handleGenerate}
          />
        </div>
      )}

      {activeTab === 'shortlist' && (
        <ShortlistView
          items={shortlist}
          compareSlugs={compareSlugs}
          onRemove={(slug) =>
            setShortlist((prev) => prev.filter((item) => item.slug !== slug))
          }
          onClearAll={() => {
            setShortlist([]);
            onNotify('Shortlist cleared');
          }}
          onUpdateMeta={handleUpdateSavedMeta}
          onToggleCompare={handleToggleCompare}
          onInspect={setInspectedItem}
          onCopy={handleCopy}
          copiedId={copiedId}
          onGoToGenerator={() => setActiveTab('generator')}
        />
      )}

      {activeTab === 'compare' && (
        <CompareView
          items={compareItems}
          savedSlugs={savedSlugs}
          onRemove={(slug) =>
            setCompareItems((prev) => prev.filter((item) => item.slug !== slug))
          }
          onClearAll={() => setCompareItems([])}
          onToggleSave={handleToggleSave}
          onCopy={handleCopy}
          copiedId={copiedId}
          onGoToGenerator={() => setActiveTab('generator')}
        />
      )}

      {activeTab === 'history' && (
        <HistoryView
          sessions={history}
          onRestore={handleRestoreSession}
          onDelete={(id) =>
            setHistory((prev) => prev.filter((session) => session.id !== id))
          }
          onClearAll={() => {
            setHistory([]);
            onNotify('History cleared');
          }}
          onGoToGenerator={() => setActiveTab('generator')}
        />
      )}

      <NameInspectorDrawer
        item={inspectedItem}
        savedEntry={inspectedItem ? savedLookup.get(inspectedItem.slug) : undefined}
        isCompared={inspectedItem ? compareSlugs.has(inspectedItem.slug) : false}
        onClose={() => setInspectedItem(null)}
        onToggleSave={handleToggleSave}
        onToggleCompare={handleToggleCompare}
        onUpdateSavedMeta={handleUpdateSavedMeta}
        onCopy={handleCopy}
        copiedId={copiedId}
      />
    </div>
  );
};

import React, { useState, KeyboardEvent } from 'react';
import { Plus, RefreshCw, RotateCcw, X } from 'lucide-react';
import { GeneratorConfig, NameStyle, NamingPattern } from '../types';
import { SUGGESTED_KEYWORDS } from '../utils/nameGenerator';

interface KeywordStudioProps {
  config: GeneratorConfig;
  onChangeConfig: (next: GeneratorConfig) => void;
  onGenerate: () => void;
  onReset: () => void;
  isGenerating: boolean;
}

const STYLE_OPTIONS: NameStyle[] = [
  'All',
  'Modern',
  'Technical',
  'Editorial',
  'Playful',
  'Short',
];

const PATTERN_OPTIONS: Array<{ id: NamingPattern; label: string }> = [
  { id: 'Blend', label: 'Blends' },
  { id: 'Compound', label: 'Compounds' },
  { id: 'Affix', label: 'Prefix & Suffix' },
  { id: 'Coined', label: 'Coined' },
];

const BATCH_OPTIONS: Array<12 | 24 | 36> = [12, 24, 36];

export const KeywordStudio: React.FC<KeywordStudioProps> = ({
  config,
  onChangeConfig,
  onGenerate,
  onReset,
  isGenerating,
}) => {
  const [inputValue, setInputValue] = useState('');

  const addKeyword = (raw: string) => {
    const pieces = raw
      .split(',')
      .map((p) => p.trim().toLowerCase().replace(/[^a-z0-9-]/g, ''))
      .filter((p) => p.length >= 2);
    if (pieces.length === 0) return;

    const merged = Array.from(new Set([...config.keywords, ...pieces])).slice(0, 8);
    onChangeConfig({ ...config, keywords: merged });
    setInputValue('');
  };

  const removeKeyword = (word: string) => {
    onChangeConfig({
      ...config,
      keywords: config.keywords.filter((k) => k !== word),
    });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (inputValue.trim()) {
        addKeyword(inputValue);
      } else if (e.key === 'Enter') {
        onGenerate();
      }
    } else if (e.key === 'Backspace' && !inputValue && config.keywords.length > 0) {
      removeKeyword(config.keywords[config.keywords.length - 1]);
    }
  };

  const togglePattern = (pattern: NamingPattern) => {
    const exists = config.patterns.includes(pattern);
    if (exists && config.patterns.length === 1) return; // keep at least one active
    onChangeConfig({
      ...config,
      patterns: exists
        ? config.patterns.filter((p) => p !== pattern)
        : [...config.patterns, pattern],
    });
  };

  const availableSuggestions = SUGGESTED_KEYWORDS.filter(
    (kw) => !config.keywords.includes(kw)
  ).slice(0, 10);

  return (
    <section
      aria-label="Keyword input and naming controls"
      className="rounded-xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-800 p-5 sm:p-6"
    >
      {/* Top heading row */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 mb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 [text-wrap:balance]">
            2D-to-3D Name Generator
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Add keywords related to your editing workflow to craft domain-ready names, taglines, and wordmark previews.
          </p>
        </div>
        <span className="font-mono-tabular text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
          {config.keywords.length} / 8 keywords
        </span>
      </div>

      {/* Keyword tag input */}
      <div className="space-y-3">
        <label
          htmlFor="keyword-input"
          className="block text-xs font-medium text-slate-600 dark:text-slate-300"
        >
          Core Keywords
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div
            className="flex-1 min-h-[44px] flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0b0e14] px-2.5 py-1.5 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15 transition-colors"
          >
            {config.keywords.map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => removeKeyword(word)}
                aria-label={`Remove keyword ${word}`}
                className="inline-flex items-center gap-1 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-600 transition-colors whitespace-nowrap"
              >
                <span>{word}</span>
                <X className="h-3 w-3 text-slate-400" />
              </button>
            ))}
            <input
              id="keyword-input"
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                config.keywords.length === 0
                  ? 'Type keywords like depth, relief, prism and press Enter'
                  : config.keywords.length >= 8
                  ? 'Maximum 8 keywords reached'
                  : 'Add another keyword...'
              }
              disabled={config.keywords.length >= 8}
              className="flex-1 min-w-[160px] bg-transparent py-1 px-1 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none disabled:cursor-not-allowed"
            />
            {inputValue.trim() && config.keywords.length < 8 && (
              <button
                type="button"
                onClick={() => addKeyword(inputValue)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onGenerate}
              disabled={isGenerating}
              className="inline-flex h-[44px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-700 active:scale-[0.99] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#111622] disabled:opacity-70"
            >
              <RefreshCw className={`h-4 w-4 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{isGenerating ? 'Generating...' : 'Generate Names'}</span>
            </button>
            <button
              type="button"
              onClick={onReset}
              title="Reset filters"
              aria-label="Reset keywords and filters"
              className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0b0e14] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Interactive seed suggestions */}
        {availableSuggestions.length > 0 && config.keywords.length < 8 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-xs text-slate-400 dark:text-slate-500 mr-1">
              Quick add:
            </span>
            {availableSuggestions.map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => addKeyword(word)}
                className="rounded-md px-2 py-0.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-800/70 hover:bg-slate-200/80 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
              >
                + {word}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="my-5 border-t border-slate-200/80 dark:border-slate-800/80" />

      {/* Controls row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Tone / Style segmented control */}
        <div className="xl:col-span-5">
          <div className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            Style & Tone
          </div>
          <div
            role="group"
            aria-label="Style and tone filter"
            className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0b0e14]"
          >
            {STYLE_OPTIONS.map((style) => {
              const active = config.style === style;
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() => onChangeConfig({ ...config, style })}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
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
        </div>

        {/* Naming pattern selector */}
        <div className="xl:col-span-4">
          <div className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            Naming Pattern
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {PATTERN_OPTIONS.map((opt) => {
              const active = config.patterns.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => togglePattern(opt.id)}
                  aria-pressed={active}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'border-blue-600/40 bg-blue-50 text-blue-700 dark:border-blue-500/50 dark:bg-blue-950/50 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Max length + batch count */}
        <div className="xl:col-span-3 flex flex-col sm:flex-row xl:flex-col gap-3.5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="max-length-slider"
                className="text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Max Length
              </label>
              <span className="font-mono-tabular text-xs font-medium text-slate-900 dark:text-slate-100">
                {config.maxLength} chars
              </span>
            </div>
            <input
              id="max-length-slider"
              type="range"
              min={6}
              max={16}
              step={1}
              value={config.maxLength}
              onChange={(e) =>
                onChangeConfig({ ...config, maxLength: Number(e.target.value) })
              }
              className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-slate-200 dark:bg-slate-700 accent-blue-600"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-0.5 rounded-md bg-slate-100 dark:bg-[#0b0e14]">
              {BATCH_OPTIONS.map((count) => {
                const active = config.batchSize === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, batchSize: count })}
                    className={`px-2 py-1 text-xs font-mono-tabular font-medium rounded transition-colors ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {count}
                  </button>
                );
              })}
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={config.includeNumbers}
                onChange={(e) =>
                  onChangeConfig({ ...config, includeNumbers: e.target.checked })
                }
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-600 dark:bg-slate-800"
              />
              Allow &ldquo;3D&rdquo;
            </label>
          </div>
        </div>
      </div>
    </section>
  );
};

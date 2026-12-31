import React from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { GenerationSession } from '../types';

interface HistoryViewProps {
  sessions: GenerationSession[];
  onRestore: (session: GenerationSession) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onGoToGenerator: () => void;
}

function formatTimestamp(ts: number): string {
  const date = new Date(ts);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  sessions,
  onRestore,
  onDelete,
  onClearAll,
  onGoToGenerator,
}) => {
  if (sessions.length === 0) {
    return (
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] px-6 py-16 text-center">
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
          No generation history yet
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Each time you generate a batch of names, the session is logged here so you can jump back to earlier keyword combinations.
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
    <section className="space-y-5" aria-label="Generation history">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Session History
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            {sessions.length} recent {sessions.length === 1 ? 'session' : 'sessions'} saved locally.
          </p>
        </div>

        <button
          type="button"
          onClick={onClearAll}
          className="text-xs font-medium text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 transition-colors whitespace-nowrap"
        >
          Clear history
        </button>
      </div>

      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
        {sessions.map((session) => (
          <div
            key={session.id}
            className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/25 transition-colors"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono-tabular">{formatTimestamp(session.createdAt)}</span>
                <span aria-hidden="true">·</span>
                <span>{session.style} style</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{session.count} names</span>
              </div>
              <div className="mt-1.5 text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                Keywords: {session.keywords.length > 0 ? session.keywords.join(', ') : 'Default 2D-to-3D pool'}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                Sample: {session.sampleNames.join(' · ')}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onRestore(session)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restore</span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(session.id)}
                aria-label="Delete session"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

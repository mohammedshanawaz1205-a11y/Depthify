import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { LandingPage } from './components/LandingPage';
import { ReliefStudio } from './components/ReliefStudio';
import { NameLab } from './components/NameLab';

type SitePage = 'home' | 'studio' | 'names';

const THEME_KEY = 'depthify_theme_v1';

function readTheme(): boolean {
  try {
    const raw = window.localStorage.getItem(THEME_KEY);
    if (raw === null) return true;
    return JSON.parse(raw) === true;
  } catch {
    return true;
  }
}

export default function App() {
  const [page, setPage] = useState<SitePage>('home');
  const [studioSampleId, setStudioSampleId] = useState<string | undefined>(undefined);
  const [isDark, setIsDark] = useState<boolean>(readTheme);
  const [toast, setToast] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem(THEME_KEY, JSON.stringify(isDark));
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
    };
  }, []);

  const navigate = (nextPage: SitePage, sampleId?: string) => {
    if (nextPage === 'studio') setStudioSampleId(sampleId);
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToSection = (sectionId: string) => {
    if (page !== 'home') {
      setPage('home');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 90);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleCopyShareUrl = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setShareCopied(true);
    showToast('Website link copied to clipboard');
    if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
    shareTimerRef.current = window.setTimeout(() => setShareCopied(false), 2000);
  };

  // Full-bleed pro 3D workspace mode (no marketing header/footer)
  if (page === 'studio') {
    return (
      <div className="min-h-screen bg-[#0b0f15] text-zinc-100">
        <ReliefStudio
          initialSampleId={studioSampleId}
          onNotify={showToast}
          onExitToHome={() => navigate('home')}
        />
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 rounded-lg border border-[#2a384b] bg-[#10161f] text-zinc-100 px-4 py-2.5 text-xs font-medium shadow-xl"
          >
            {toast}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f8fa] dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-[#09090b]/88 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800/80">
        <div className="max-w-[1320px] h-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="font-display text-xl font-semibold tracking-tight text-zinc-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded"
          >
            Depthify
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Main navigation"
            className="flex items-center gap-5 sm:gap-7 text-sm font-medium overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`whitespace-nowrap shrink-0 transition-colors border-b-2 py-1 ${
                page === 'home'
                  ? 'border-sky-500 text-zinc-900 dark:text-white'
                  : 'border-transparent text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('use-cases')}
              className="hidden sm:inline-block whitespace-nowrap shrink-0 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors py-1 border-b-2 border-transparent"
            >
              Use Cases
            </button>
            <button
              type="button"
              onClick={() => navigate('studio')}
              className="whitespace-nowrap shrink-0 transition-colors border-b-2 border-transparent py-1 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            >
              3D Studio
            </button>
            <button
              type="button"
              onClick={() => navigate('names')}
              className={`hidden md:inline-block whitespace-nowrap shrink-0 transition-colors border-b-2 py-1 ${
                page === 'names'
                  ? 'border-sky-500 text-zinc-900 dark:text-white'
                  : 'border-transparent text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              Name Lab
            </button>
          </nav>

          {/* Zone 3: 1 primary action (clean sky blue, zero purple) */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('studio')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Start Converting</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {page === 'home' && (
          <LandingPage
            onOpenStudio={(sampleId) => navigate('studio', sampleId)}
            onOpenNameLab={() => navigate('names')}
            onCopyShareUrl={handleCopyShareUrl}
            shareCopied={shareCopied}
          />
        )}

        {page === 'names' && <NameLab onNotify={showToast} />}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#09090b]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
              Depthify — AI-powered 2D to 3D conversion
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Built with Depth Anything V2 + Transformers.js + Three.js
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-zinc-500 dark:text-zinc-400">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('use-cases')}
              className="hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              Use Cases
            </button>
            <button
              type="button"
              onClick={() => navigate('studio')}
              className="hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              3D Studio
            </button>
            <button
              type="button"
              onClick={() => navigate('names')}
              className="hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              Name Lab
            </button>
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2.5 text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

import { Moon, RotateCcw, Sparkles, Sun, FileText } from 'lucide-react';
import type { ReadinessStatus } from '../types/clarityflow';

interface HeaderProps {
  readinessScore: number | null;
  readinessStatus: ReadinessStatus | null;
  isDark: boolean;
  onToggleTheme: () => void;
  onLoadSample: () => void;
  onReset: () => void;
  hasContent: boolean;
}

export function Header({
  readinessScore,
  readinessStatus,
  isDark,
  onToggleTheme,
  onLoadSample,
  onReset,
  hasContent,
}: HeaderProps) {
  const getStatusStyles = (status: ReadinessStatus) => {
    switch (status) {
      case 'Ready':
        return {
          pill: 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/50 dark:border-emerald-800/60 dark:text-emerald-300',
          badge: 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300',
          dot: 'bg-emerald-500',
        };
      case 'Needs Clarification':
        return {
          pill: 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/50 dark:border-amber-800/60 dark:text-amber-300',
          badge: 'bg-amber-500/15 text-amber-700 dark:bg-amber-400/20 dark:text-amber-300',
          dot: 'bg-amber-500',
        };
      case 'Not Ready':
        return {
          pill: 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/50 dark:border-rose-800/60 dark:text-rose-300',
          badge: 'bg-rose-500/15 text-rose-700 dark:bg-rose-400/20 dark:text-rose-300',
          dot: 'bg-rose-500',
        };
    }
  };

  const styles = readinessStatus ? getStatusStyles(readinessStatus) : null;

  return (
    <header className="h-14 shrink-0 border-b border-zinc-200 dark:border-zinc-800 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md px-4 lg:px-6 flex items-center justify-between gap-3">
      {/* Left: Logo */}
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center shadow-xs">
          <Sparkles className="w-4 h-4" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-semibold text-sm tracking-tight text-zinc-900 dark:text-zinc-100">
            ClarityFlow
          </span>
          <span className="hidden sm:inline-block text-[11px] font-medium px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">
            Stateless Workspace
          </span>
        </div>
      </div>

      {/* Center: Readiness Score Pill */}
      <div className="flex items-center">
        {readinessScore !== null && readinessStatus && styles ? (
          <div
            className={`inline-flex items-center gap-2.5 px-3 py-1 rounded-full border text-xs font-medium transition-all ${styles.pill}`}
          >
            <span className={`w-2 h-2 rounded-full ${styles.dot}`} />
            <span className="text-zinc-600 dark:text-zinc-300 font-normal">Readiness</span>
            <span className="font-semibold tabular-nums">{readinessScore}/100</span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${styles.badge}`}>
              {readinessStatus}
            </span>
          </div>
        ) : (
          <div className="hidden md:inline-flex items-center gap-2 px-3 py-1 rounded-full border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-600" />
            Awaiting analysis
          </div>
        )}
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onLoadSample}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 transition-colors cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
          <span className="hidden sm:inline">Load Sample Request</span>
          <span className="sm:hidden">Sample</span>
        </button>

        <button
          type="button"
          onClick={onReset}
          disabled={!hasContent}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          title="Reset workspace"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 transition-colors cursor-pointer"
          aria-label="Toggle light/dark theme"
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}

export function StudioBrand(){
  return <strong className="studio-brand"><svg aria-hidden="true" viewBox="0 0 24 24" width="27" height="27"><defs><linearGradient id="studio-bolt" x2="1" y2="1"><stop stopColor="#A855F7"/><stop offset="1" stopColor="#3B82F6"/></linearGradient></defs><path fill="url(#studio-bolt)" d="M14 1 3 14h7l-1 9L21 9h-8z"/></svg>Clarity<b>Flow</b></strong>
}

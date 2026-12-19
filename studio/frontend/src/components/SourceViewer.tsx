import { useEffect, useMemo, useRef } from 'react';
import { Lock, Play, Loader2, AlertCircle } from 'lucide-react';
import type { HighlightRange } from '../types/clarityflow';

interface SourceViewerProps {
  rawText: string;
  onChangeText: (text: string) => void;
  isLocked: boolean;
  isAnalyzing: boolean;
  error: string | null;
  highlights: HighlightRange[];
  onAnalyze: () => void;
}

export function SourceViewer({
  rawText,
  onChangeText,
  isLocked,
  isAnalyzing,
  error,
  highlights,
  onAnalyze,
}: SourceViewerProps) {
  const firstMarkRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isLocked && highlights.length > 0 && firstMarkRef.current) {
      firstMarkRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [isLocked, highlights]);

  // Build non-overlapping sorted segments for rendering highlights
  const segments = useMemo(() => {
    if (!isLocked || highlights.length === 0) {
      return [{ text: rawText, highlight: null as HighlightRange | null }];
    }

    const valid = highlights
      .filter((h) => h.start >= 0 && h.end > h.start && h.end <= rawText.length)
      .sort((a, b) => a.start - b.start);

    if (valid.length === 0) {
      return [{ text: rawText, highlight: null as HighlightRange | null }];
    }

    const result: Array<{ text: string; highlight: HighlightRange | null }> = [];
    let cursor = 0;

    for (const h of valid) {
      const start = Math.max(cursor, h.start);
      if (start > cursor) {
        result.push({ text: rawText.slice(cursor, start), highlight: null });
      }
      if (h.end > start) {
        result.push({ text: rawText.slice(start, h.end), highlight: h });
        cursor = h.end;
      }
    }

    if (cursor < rawText.length) {
      result.push({ text: rawText.slice(cursor), highlight: null });
    }

    return result;
  }, [rawText, isLocked, highlights]);

  let markAssigned = false;

  return (
    <section className="flex flex-col h-full bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
      {/* Pane Header */}
      <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 bg-zinc-50/70 dark:bg-zinc-900/80">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Client Request Source
          </h2>
          {isLocked && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
              <Lock className="w-3 h-3" />
              Immutable
            </span>
          )}
        </div>

        <span className="text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
          {rawText.length.toLocaleString()} chars
        </span>
      </div>

      {/* Error Banner (non-destructive: never clears input) */}
      {error && (
        <div className="mx-4 mt-3 p-3 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Analysis failed</p>
            <p className="text-rose-600 dark:text-rose-400 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Body: Editable Textarea OR Locked Read-Only Highlighter */}
      <div className="flex-1 min-h-0 p-4 overflow-y-auto">
        {!isLocked ? (
          <textarea
            value={rawText}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder="Paste an unstructured client email, Slack thread, or meeting notes here...&#10;&#10;Or click 'Load Sample Request' in the header to test with the Bean & Leaf Cafe brief."
            className="w-full h-full min-h-[260px] resize-none bg-transparent text-sm leading-relaxed text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none font-normal"
            spellCheck={false}
          />
        ) : (
          <div className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap select-text">
            {segments.map((seg, idx) => {
              if (!seg.highlight) {
                return <span key={idx}>{seg.text}</span>;
              }
              const isFirst = !markAssigned;
              if (isFirst) markAssigned = true;

              const markClass =
                seg.highlight.variant === 'conflict'
                  ? 'bg-rose-200/80 dark:bg-rose-500/30 text-rose-950 dark:text-rose-100 ring-1 ring-rose-400/60 rounded-xs px-0.5 py-0.5 transition-colors'
                  : 'bg-amber-200/80 dark:bg-amber-400/25 text-zinc-950 dark:text-amber-100 ring-1 ring-amber-400/60 rounded-xs px-0.5 py-0.5 transition-colors';

              return (
                <mark
                  key={idx}
                  ref={isFirst ? firstMarkRef : undefined}
                  className={markClass}
                >
                  {seg.text}
                </mark>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Action Bar (only shown before analysis) */}
      {!isLocked && (
        <div className="px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/80 flex items-center justify-between gap-3">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Source locks after analysis for verbatim quote tracing.
          </p>
          <button
            type="button"
            onClick={onAnalyze}
            disabled={isAnalyzing || !rawText.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-xs cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Analyze Request
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}

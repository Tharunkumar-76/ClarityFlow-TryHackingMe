import { useMemo, useState } from 'react';
import { Check, Copy, MessageSquare } from 'lucide-react';
import type { ClarificationQuestion, PriorityLevel } from '../types/clarityflow';

interface QuestionsTabProps {
  questions: ClarificationQuestion[];
  onSelectRequirementId: (reqId: string) => void;
}

const PRIORITY_ORDER: Record<PriorityLevel, number> = {
  P1: 1,
  P2: 2,
  P3: 3,
};

const PRIORITY_STYLES: Record<PriorityLevel, string> = {
  P1: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60',
  P2: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
  P3: 'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
};

export function QuestionsTab({ questions, onSelectRequirementId }: QuestionsTabProps) {
  const [copied, setCopied] = useState(false);

  const sorted = useMemo(
    () => [...questions].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]),
    [questions],
  );

  const handleCopyQuestions = async () => {
    const lines = [
      'Hi team! Before we kick off, could you clarify a few quick points?',
      '',
      ...sorted.map((q, i) => `${i + 1}. [${q.priority}] (${q.requirement_id}) ${q.question}`),
      '',
      'Thanks!',
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Clarification Questions ({sorted.length})
          </h3>
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">
            Sorted by priority (P1 blockers first). Click a card to trace in source.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyQuestions}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              Copied for WhatsApp/Email
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-zinc-400" />
              Copy WhatsApp/Email
            </>
          )}
        </button>
      </div>

      <div className="space-y-2.5">
        {sorted.map((q) => (
          <button
            key={q.id}
            type="button"
            onClick={() => onSelectRequirementId(q.requirement_id)}
            className="w-full text-left p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 hover:border-zinc-300 dark:hover:border-zinc-700 transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${PRIORITY_STYLES[q.priority]}`}
              >
                {q.priority}
              </span>
              <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                {q.requirement_id}
              </span>
            </div>

            <div className="flex items-start gap-2">
              <MessageSquare className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
              <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed">
                {q.question}
              </p>
            </div>

            {q.context && (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1.5 pl-5.5">
                {q.context}
              </p>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

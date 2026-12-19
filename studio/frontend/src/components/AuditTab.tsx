import { AlertTriangle, CheckCircle2, HelpCircle, CircleDashed, Quote, ArrowDownRight } from 'lucide-react';
import type { ConflictItem, RequirementItem, RequirementStatus } from '../types/clarityflow';

interface AuditTabProps {
  conflicts: ConflictItem[];
  requirements: RequirementItem[];
  activeHighlightId: string | null;
  onSelectConflict: (conflict: ConflictItem) => void;
  onSelectRequirement: (req: RequirementItem) => void;
}

const STATUS_META: Record<
  RequirementStatus,
  {
    label: string;
    icon: typeof CheckCircle2;
    badgeClass: string;
    borderClass: string;
  }
> = {
  confirmed: {
    label: 'Confirmed',
    icon: CheckCircle2,
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
    borderClass: 'border-zinc-200 dark:border-zinc-800',
  },
  unclear: {
    label: 'Unclear',
    icon: HelpCircle,
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
    borderClass: 'border-amber-200/80 dark:border-amber-800/50',
  },
  missing: {
    label: 'Missing',
    icon: CircleDashed,
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
    borderClass: 'border-rose-200/80 dark:border-rose-800/50',
  },
};

export function AuditTab({
  conflicts,
  requirements,
  activeHighlightId,
  onSelectConflict,
  onSelectRequirement,
}: AuditTabProps) {
  const grouped: Record<RequirementStatus, RequirementItem[]> = {
    confirmed: requirements.filter((r) => r.status === 'confirmed'),
    unclear: requirements.filter((r) => r.status === 'unclear'),
    missing: requirements.filter((r) => r.status === 'missing'),
  };

  return (
    <div className="space-y-5">
      {/* Conflict Warning Banner(s) */}
      {conflicts.length > 0 && (
        <div className="space-y-2.5">
          {conflicts.map((conflict) => {
            const isActive = activeHighlightId === conflict.id;
            return (
              <button
                key={conflict.id}
                type="button"
                onClick={() => onSelectConflict(conflict)}
                className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                  isActive
                    ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 dark:border-rose-600 ring-2 ring-rose-500/20'
                    : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 hover:border-rose-300 dark:hover:border-rose-700'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                        {conflict.title}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300">
                        Click to highlight both quotes
                      </span>
                    </div>
                    <p className="text-xs text-rose-700 dark:text-rose-300/90 mt-1 leading-relaxed">
                      {conflict.description}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Requirement Groups */}
      {(['confirmed', 'unclear', 'missing'] as RequirementStatus[]).map((status) => {
        const items = grouped[status];
        if (items.length === 0) return null;
        const meta = STATUS_META[status];
        const Icon = meta.icon;

        return (
          <details open key={status} className="space-y-2.5">
            <summary className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Icon className="w-3.5 h-3.5" />
                {meta.label} ({items.length})
              </h3>
            </summary>

            <div className="space-y-2.5">
              {items.map((req) => {
                const isActive = activeHighlightId === req.id;
                const hasQuote = Boolean(req.verbatim_quote);

                return (
                  <div
                    key={req.id}
                    onClick={() => hasQuote && onSelectRequirement(req)}
                    className={`p-3.5 rounded-xl border bg-white dark:bg-zinc-900/80 transition-all ${
                      hasQuote ? 'cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700' : ''
                    } ${
                      isActive
                        ? 'ring-2 ring-amber-400/40 border-amber-400 dark:border-amber-500'
                        : meta.borderClass
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                          {req.id}
                        </span>
                        <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {req.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {req.was_downgraded && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/60"
                            title={req.downgrade_reason || 'Auto-downgraded due to conflict or ambiguity'}
                          >
                            <ArrowDownRight className="w-3 h-3" />
                            Auto-downgraded
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1.5 leading-relaxed">
                      {req.description}
                    </p>

                    {req.verbatim_quote && (
                      <div className="mt-2.5 inline-flex items-start gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/80 dark:border-zinc-700/70 text-[11px] text-zinc-600 dark:text-zinc-300 max-w-full">
                        <Quote className="w-3 h-3 shrink-0 mt-0.5 text-zinc-400" />
                        <span className="italic line-clamp-2">“{req.verbatim_quote}”</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </details>
        );
      })}
    </div>
  );
}

import { useState } from 'react';
import { Check, Copy, Pencil, CheckSquare, Square } from 'lucide-react';
import type { BriefSection, ChecklistItem } from '../types/clarityflow';

interface BriefChecklistTabProps {
  brief: BriefSection[];
  checklist: ChecklistItem[];
  onUpdateBrief: (id: string, content: string) => void;
  onToggleChecklist: (id: string) => void;
  onUpdateChecklistText: (id: string, description: string) => void;
}

export function BriefChecklistTab({
  brief,
  checklist,
  onUpdateBrief,
  onToggleChecklist,
  onUpdateChecklistText,
}: BriefChecklistTabProps) {
  const [editingBriefId, setEditingBriefId] = useState<string | null>(null);
  const [editingCheckId, setEditingCheckId] = useState<string | null>(null);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [copiedChecklist, setCopiedChecklist] = useState(false);

  const handleCopyBrief = async () => {
    const text = brief
      .map((s) => `## ${s.label}${s.is_tbc ? ' [To be confirmed]' : ''}\n${s.content}`)
      .join('\n\n');
    await navigator.clipboard.writeText(text);
    setCopiedBrief(true);
    setTimeout(() => setCopiedBrief(false), 1800);
  };

  const handleCopyChecklist = async () => {
    const text = checklist
      .map((c) => `- [${c.completed ? 'x' : ' '}] (${c.requirement_id}) ${c.description}`)
      .join('\n');
    await navigator.clipboard.writeText(text);
    setCopiedChecklist(true);
    setTimeout(() => setCopiedChecklist(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Project Brief Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Confirmed-Only Project Brief
            </h3>
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">
              Click any section to edit inline before copying.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyBrief}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {copiedBrief ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                Copied Brief
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-zinc-400" />
                Copy Brief
              </>
            )}
          </button>
        </div>

        <div className="space-y-2.5">
          {brief.map((section) => {
            const isEditing = editingBriefId === section.id;
            return (
              <div
                key={section.id}
                className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {section.label}
                    </span>
                    {section.is_tbc && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                        To be confirmed
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingBriefId(isEditing ? null : section.id)}
                    className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                    title={isEditing ? 'Done editing' : 'Edit section'}
                  >
                    {isEditing ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Pencil className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {isEditing ? (
                  <textarea
                    value={section.content}
                    onChange={(e) => onUpdateBrief(section.id, e.target.value)}
                    onBlur={() => setEditingBriefId(null)}
                    autoFocus
                    rows={3}
                    className="w-full text-xs leading-relaxed text-zinc-800 dark:text-zinc-200 bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-zinc-400/30"
                  />
                ) : (
                  <p
                    onClick={() => setEditingBriefId(section.id)}
                    className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300 whitespace-pre-line cursor-text"
                  >
                    {section.content}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Deliverables Checklist Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Deliverables Checklist ({checklist.filter((c) => c.completed).length}/{checklist.length})
          </h3>
          <button
            type="button"
            onClick={handleCopyChecklist}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {copiedChecklist ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                Copied Checklist
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-zinc-400" />
                Copy Checklist
              </>
            )}
          </button>
        </div>

        <div className="space-y-2">
          {checklist.map((item) => {
            const isEditing = editingCheckId === item.id;
            return (
              <div
                key={item.id}
                className="flex items-start gap-2.5 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80"
              >
                <button
                  type="button"
                  onClick={() => onToggleChecklist(item.id)}
                  className="mt-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer shrink-0"
                  aria-label={item.completed ? 'Uncheck deliverable' : 'Check deliverable'}
                >
                  {item.completed ? (
                    <CheckSquare className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Square className="w-4 h-4" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                      {item.requirement_id}
                    </span>
                  </div>

                  {isEditing ? (
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => onUpdateChecklistText(item.id, e.target.value)}
                      onBlur={() => setEditingCheckId(null)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setEditingCheckId(null);
                      }}
                      autoFocus
                      className="mt-1 w-full text-xs text-zinc-800 dark:text-zinc-200 bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded px-2 py-1 focus:outline-none"
                    />
                  ) : (
                    <p
                      onClick={() => setEditingCheckId(item.id)}
                      className={`mt-1 text-xs leading-relaxed cursor-text ${
                        item.completed
                          ? 'line-through text-zinc-400 dark:text-zinc-500'
                          : 'text-zinc-700 dark:text-zinc-200'
                      }`}
                    >
                      {item.description}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setEditingCheckId(isEditing ? null : item.id)}
                  className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
                  title="Edit deliverable"
                >
                  {isEditing ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Pencil className="w-3.5 h-3.5" />}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

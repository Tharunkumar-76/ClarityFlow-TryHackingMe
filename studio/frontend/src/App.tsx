import type { Provider } from './ProviderSettings'
import { analyzeRequest } from './services/api';
import { useEffect, useRef, useState } from 'react';
import { ClipboardList, FileCheck2, MessageCircleQuestion, Sparkles } from 'lucide-react';
import { SourceViewer } from './components/SourceViewer';
import { AuditTab } from './components/AuditTab';
import { BriefChecklistTab } from './components/BriefChecklistTab';
import { QuestionsTab } from './components/QuestionsTab';
import type {
  AnalyzeResponse,
  ConflictItem,
  HighlightRange,
  RequirementItem,
} from './types/clarityflow';

type RightTab = 'audit' | 'brief' | 'questions';

function resolveSpan(
  rawText: string,
  quote: string | null,
  startOffset: number | null,
  endOffset: number | null,
  variant: 'requirement' | 'conflict',
): HighlightRange | null {
  if (
    startOffset !== null &&
    endOffset !== null &&
    startOffset >= 0 &&
    endOffset > startOffset &&
    endOffset <= rawText.length
  ) {
    return { start: startOffset, end: endOffset, variant };
  }
  if (quote) {
    const idx = rawText.indexOf(quote);
    if (idx !== -1) {
      return { start: idx, end: idx + quote.length, variant };
    }
  }
  return null;
}

export function App({source='', sample=false, provider, onApprove}:{
  source?:string; sample?:boolean; provider?:Provider; onApprove?:(brief:string)=>void
} = {}) {
  const [rawText,setRawText] = useState(source);
  const [isAnalyzing,setIsAnalyzing] = useState(Boolean(source));
  const [error,setError] = useState<string|null>(null);
  const [analysis,setAnalysis] = useState<AnalyzeResponse|null>(null);
  const [activeTab,setActiveTab] = useState<RightTab>('audit');
  const [highlights,setHighlights] = useState<HighlightRange[]>([]);
  const [activeHighlightId,setActiveHighlightId] = useState<string|null>(null);
  const [answers,setAnswers] = useState<Record<string,string>>({});
  const initial = useRef(source);
  async function handleAnalyze(text=rawText) {
    setError(null);
    setIsAnalyzing(true);
    try {
      setAnalysis(await analyzeRequest(text, sample && text===source, provider));
      setActiveTab('audit');
      setHighlights([]);
      setActiveHighlightId(null);
      setAnswers({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  }
  useEffect(()=>{
    const submitted = initial.current;
    initial.current = "";
    if(submitted) void handleAnalyze(submitted);
    // The parent keys this workspace by submission.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  const handleSelectRequirement = (req: RequirementItem) => {
    const range = resolveSpan(
      rawText,
      req.verbatim_quote,
      req.start_offset,
      req.end_offset,
      'requirement',
    );
    setActiveHighlightId(req.id);
    setHighlights(range ? [range] : []);
  };

  const handleSelectConflict = (conflict: ConflictItem) => {
    const ranges = conflict.quotes
      .map((q) => resolveSpan(rawText, q.text, q.start_offset, q.end_offset, 'conflict'))
      .filter((r): r is HighlightRange => r !== null);
    setActiveHighlightId(conflict.id);
    setHighlights(ranges);
  };

  const handleSelectRequirementById = (reqId: string) => {
    if (!analysis) return;
    const req = analysis.requirements.find((r) => r.id === reqId);
    if (req) {
      handleSelectRequirement(req);
    }
  };

  const handleUpdateBrief = (id: string, content: string) => {
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            brief: prev.brief.map((b) => (b.id === id ? { ...b, content } : b)),
          }
        : prev,
    );
  };

  const handleToggleChecklist = (id: string) => {
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            checklist: prev.checklist.map((c) =>
              c.id === id ? { ...c, completed: !c.completed } : c,
            ),
          }
        : prev,
    );
  };

  const handleUpdateChecklistText = (id: string, description: string) => {
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            checklist: prev.checklist.map((c) => (c.id === id ? { ...c, description } : c)),
          }
        : prev,
    );
  };

  const tabs: Array<{ id: RightTab; label: string; icon: typeof ClipboardList }> = [
    { id: 'audit', label: 'Audit', icon: ClipboardList },
    { id: 'brief', label: 'Brief & Checklist', icon: FileCheck2 },
    { id: 'questions', label: 'Clarification Questions', icon: MessageCircleQuestion },
  ];

  return (
    <div className="clarifier dark">
      {analysis&&<div className="clarifier-actions">
        <span key={analysis.readiness_score} className="readiness">Readiness {analysis.readiness_score}/100</span>
        <button className="primary" onClick={()=>onApprove?.(JSON.stringify({
          brief:analysis.brief.filter(item=>!item.is_tbc).map(({label,content})=>({label,content})),
          deliverables:analysis.checklist.filter(item=>analysis.requirements.some(req=>req.id===item.requirement_id&&req.status==='confirmed')),
          resolvedAnswers:analysis.clarification_questions.flatMap(q=>answers[q.id]?.trim()?[{id:q.id,question:q.question,answer:answers[q.id].trim()}]:[])
        },null,2))}>Approve Brief &amp; Build App →</button>
      </div>}
      {/* Split-Screen Workspace */}
      <div className="flex-1 min-h-0 p-3 lg:p-5 grid grid-cols-1 lg:grid-cols-2 gap-4 max-w-[1600px] w-full mx-auto">
        {/* Left Pane: Immutable Source Viewer */}
        <SourceViewer
          rawText={rawText}
          onChangeText={setRawText}
          isLocked={Boolean(analysis)}
          isAnalyzing={isAnalyzing}
          error={error}
          highlights={highlights}
          onAnalyze={()=>void handleAnalyze()}
        />

        {/* Right Pane: 3-Tab Bento Workspace */}
        <section className="flex flex-col h-full bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
          {/* Tab Bar */}
          <div className="px-3 pt-2.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/80 flex items-center gap-1 overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  disabled={!analysis}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    isActive
                      ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
                      : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          <div key={activeTab} className="cf-tab-body flex-1 min-h-0 p-4 overflow-y-auto">
            {!analysis ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
                <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mb-3">
                  <Sparkles className="w-5 h-5 text-zinc-400 dark:text-zinc-500" />
                </div>
                <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Ready to structure client chaos
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mt-1.5 leading-relaxed">
                  Paste an unstructured client request on the left or click{' '}
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    Load Sample Request
                  </span>
                  , then click{' '}
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    Analyze Request
                  </span>{' '}
                  to generate the audit, brief, checklist, and clarification questions.
                </p>
              </div>
            ) : (
              <>
                {activeTab === 'audit' && (
                  <AuditTab
                    conflicts={analysis.conflicts}
                    requirements={analysis.requirements}
                    activeHighlightId={activeHighlightId}
                    onSelectConflict={handleSelectConflict}
                    onSelectRequirement={handleSelectRequirement}
                  />
                )}
                {activeTab === 'brief' && (
                  <BriefChecklistTab
                    brief={analysis.brief}
                    checklist={analysis.checklist}
                    onUpdateBrief={handleUpdateBrief}
                    onToggleChecklist={handleToggleChecklist}
                    onUpdateChecklistText={handleUpdateChecklistText}
                  />
                )}
                {activeTab === 'questions' && (
                  <><QuestionsTab
                    questions={analysis.clarification_questions}
                    onSelectRequirementId={handleSelectRequirementById}
                  />
                  {analysis.clarification_questions.map(q=><label className="answer" key={q.id}>Answer {q.id}<input value={answers[q.id]??''} onChange={event=>setAnswers({...answers,[q.id]:event.target.value})}/></label>)}</>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default App;

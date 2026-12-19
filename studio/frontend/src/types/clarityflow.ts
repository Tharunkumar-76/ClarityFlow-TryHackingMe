export type ReadinessStatus = 'Ready' | 'Needs Clarification' | 'Not Ready';

export type RequirementStatus = 'confirmed' | 'unclear' | 'missing';

export type PriorityLevel = 'P1' | 'P2' | 'P3';

export interface RequirementItem {
  id: string; // e.g., "REQ-01"
  title: string;
  description: string;
  status: RequirementStatus;
  verbatim_quote: string | null;
  start_offset: number | null;
  end_offset: number | null;
  was_downgraded: boolean;
  downgrade_reason?: string;
}

export interface ConflictItem {
  id: string;
  title: string;
  description: string;
  requirement_ids: string[];
  quotes: Array<{
    text: string;
    start_offset: number | null;
    end_offset: number | null;
  }>;
}

export interface BriefSection {
  id: string;
  label: string;
  content: string;
  is_tbc?: boolean;
}

export interface ChecklistItem {
  id: string;
  requirement_id: string;
  description: string;
  completed: boolean;
}

export interface ClarificationQuestion {
  id: string;
  priority: PriorityLevel;
  requirement_id: string;
  question: string;
  context?: string;
}

export interface AnalyzeResponse {
  readiness_score: number;
  readiness_status: ReadinessStatus;
  conflicts: ConflictItem[];
  requirements: RequirementItem[];
  brief: BriefSection[];
  checklist: ChecklistItem[];
  clarification_questions: ClarificationQuestion[];
}

export interface HighlightRange {
  start: number;
  end: number;
  variant: 'requirement' | 'conflict';
  label?: string;
}

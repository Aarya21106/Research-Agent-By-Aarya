export type ToolName = "tavily" | "consensus" | "none";

export interface PlanStep {
  step_id: string;
  description: string;
  tool_to_use: ToolName;
  expected_output: string;
}

export interface TavilyResult {
  title: string;
  url: string;
  content: string;
  score: number;
}

export interface NoveltyFlags {
  is_recent?: boolean;
  high_citations?: boolean;
  human_study?: boolean;
  peer_reviewed?: boolean;
}

export interface ConsensusPaper {
  title: string;
  authors: string[];
  year: number;
  abstract: string;
  url: string;
  citation_count?: number;
  study_type?: string;
  takeaway?: string;
  novelty_flags: NoveltyFlags;
}

export interface StepResult {
  step_id: string;
  output: string;
  sources: string[];
  confidence: number;
}

export interface ReflectionResult {
  step_id: string;
  what_was_good: string;
  what_is_missing: string;
  improvement_made: string;
  should_replan: boolean;
  replan_reason?: string;
  quality_score: number;
}

export interface NovelIdea {
  idea: string;
  supporting_papers: ConsensusPaper[];
  gap_it_fills: string;
}

export interface FinalReportData {
  executive_summary: string;
  key_findings: string[];
  novel_ideas: NovelIdea[];
  literature_gaps: string[];
  recommended_next_steps: string[];
  confidence_assessment: string;
}

export type AgentPhase =
  | "idle"
  | "planning"
  | "executing"
  | "reflecting"
  | "reporting"
  | "done";

export type AgentEvent =
  | { type: "plan"; steps: PlanStep[]; cycle: number }
  | {
      type: "step_start";
      step_id: string;
      description: string;
      index: number;
      total: number;
    }
  | { type: "step_result"; step_id: string; result: StepResult }
  | {
      type: "tool_call";
      tool: "tavily" | "consensus";
      query: string;
      step_id: string;
    }
  | {
      type: "tool_result";
      tool: "tavily" | "consensus";
      step_id: string;
      results: TavilyResult[] | ConsensusPaper[];
    }
  | { type: "reflection"; step_id: string; reflection: ReflectionResult }
  | {
      type: "improvement";
      before: PlanStep[];
      after: PlanStep[];
      reason: string;
    }
  | { type: "final_report"; report: FinalReportData }
  | { type: "error"; message: string };

export interface AgentRunState {
  events: AgentEvent[];
  phase: AgentPhase;
  startedAt: number | null;
  toolsUsed: number;
  qualityScores: number[];
  abortController: AbortController | null;
}

export interface PlannerResponse {
  steps: PlanStep[];
}

export interface ReplanContext {
  missing: string;
  priorPlan: PlanStep[];
  completedStepIds: string[];
}

import type {
  PlanStep,
  ReplanContext,
  ReflectionResult,
  StepResult,
} from "./types";

export const PLANNER_SYSTEM = `You are a goal-oriented research planner. Given a mission, break it into 3-7 concrete steps. Each step should specify: step_id, description, tool_to_use (tavily | consensus | none), and expected_output. Return as JSON with shape: { "steps": [ { "step_id": "1", "description": "...", "tool_to_use": "tavily", "expected_output": "..." } ] }`;

export const EXECUTOR_SYSTEM = `You are a research executor. Execute the given step using tool results. Be thorough and cite sources. Return JSON only: { "step_id": string, "output": string, "sources": string[], "confidence": number between 0 and 1 }`;

export const REFLECTOR_SYSTEM = `You are a self-critical research reflector. Evaluate the step output. Return JSON only: { "step_id": string, "what_was_good": string, "what_is_missing": string, "improvement_made": string, "should_replan": boolean, "replan_reason": string optional, "quality_score": number 0-10 }`;

export const REPORTER_SYSTEM = `You are a research report writer. Synthesize all step outputs into a structured report. Return JSON only: { "executive_summary": string, "key_findings": string[], "novel_ideas": [ { "idea": string, "supporting_papers": [ { "title": string, "authors": string[], "year": number, "abstract": string, "url": string } ], "gap_it_fills": string } ], "literature_gaps": string[], "recommended_next_steps": string[], "confidence_assessment": string }`;

export function buildPlannerUserMessage(
  mission: string,
  context?: ReplanContext
): string {
  if (!context) {
    return `Research mission:\n${mission}\n\nCreate a plan with 3-7 steps. Return valid JSON only.`;
  }

  return `Research mission:\n${mission}

Previous plan was incomplete. Re-plan the remaining work.

Completed step IDs: ${context.completedStepIds.join(", ") || "none"}
What is still missing: ${context.missing}
Previous plan: ${JSON.stringify(context.priorPlan, null, 2)}

Create an updated plan. Keep completed work in mind; focus on gaps. Return valid JSON only.`;
}

export function buildExecutorUserMessage(
  step: PlanStep,
  toolResults?: unknown
): string {
  const toolSection = toolResults
    ? `\n\nTool results:\n${JSON.stringify(toolResults, null, 2)}`
    : "";

  return `Execute this research step:\n${JSON.stringify(step, null, 2)}${toolSection}\n\nReturn valid JSON only.`;
}

export function buildReflectorUserMessage(
  step: PlanStep,
  output: StepResult
): string {
  return `Evaluate this step execution.

Step: ${JSON.stringify(step, null, 2)}

Output: ${JSON.stringify(output, null, 2)}

Return valid JSON only.`;
}

export function buildReporterUserMessage(
  mission: string,
  stepResults: StepResult[],
  reflections: ReflectionResult[]
): string {
  return `Research mission:\n${mission}

Step results:
${JSON.stringify(stepResults, null, 2)}

Reflections:
${JSON.stringify(reflections, null, 2)}

Synthesize a final research report. Return valid JSON only.`;
}

export function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  return trimmed;
}

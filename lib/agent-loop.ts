import { GoogleGenAI } from "@google/genai";
import {
  buildExecutorUserMessage,
  buildPlannerUserMessage,
  buildReflectorUserMessage,
  buildReporterUserMessage,
  EXECUTOR_SYSTEM,
  PLANNER_SYSTEM,
  REFLECTOR_SYSTEM,
  REPORTER_SYSTEM,
  stripJsonFences,
} from "./agent-prompts";
import { searchConsensus } from "./consensus";
import { formatSSE } from "./sse";
import { searchTavily } from "./tavily";
import type {
  AgentEvent,
  ConsensusPaper,
  FinalReportData,
  PlanStep,
  ReflectionResult,
  ReplanContext,
  StepResult,
  TavilyResult,
} from "./types";

const MODEL = "gemini-2.5-flash";
const MAX_REPLAN_CYCLES = 3;

type EmitFn = (event: AgentEvent) => void;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  return new GoogleGenAI({ apiKey });
}

async function callGeminiJson<T>(
  system: string,
  userMessage: string,
  signal?: AbortSignal,
  retry = true
): Promise<T> {
  const client = getClient();

  const MAX_RATE_RETRIES = 5;
  const RETRY_DELAYS = [5000, 15000, 30000, 60000, 60000];

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= MAX_RATE_RETRIES; attempt++) {
    try {
      const response = await client.models.generateContent({
        model: MODEL,
        contents: userMessage,
        config: {
          systemInstruction: system,
          responseMimeType: "application/json",
          temperature: 0.7,
          maxOutputTokens: 8192,
          abortSignal: signal,
        },
      });

      const raw = response.text ?? "";

      try {
        return JSON.parse(stripJsonFences(raw)) as T;
      } catch {
        if (retry) {
          return callGeminiJson<T>(
            system,
            `${userMessage}\n\nYour previous response was not valid JSON. Return valid JSON only, no markdown fences.`,
            signal,
            false
          );
        }
        throw new Error(`Failed to parse Gemini JSON response: ${raw.slice(0, 200)}`);
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      const errMsg = lastError.message;
      const isRetryable = 
        errMsg.includes("429") || 
        errMsg.includes("RESOURCE_EXHAUSTED") ||
        errMsg.includes("503") ||
        errMsg.includes("UNAVAILABLE");

      if (isRetryable && attempt < MAX_RATE_RETRIES) {
        let delay = RETRY_DELAYS[attempt] ?? 30000;
        // The API often tells us exactly how long to wait: "Please retry in 21.86s"
        const match = errMsg.match(/retry in ([\d\.]+)s/i);
        if (match && match[1]) {
          delay = Math.ceil(parseFloat(match[1]) * 1000) + 1000; // Add 1s buffer
        }
        
        console.warn(`[agent] API Busy/Rate limited (attempt ${attempt + 1}/${MAX_RATE_RETRIES}), waiting ${delay / 1000}s...`);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw lastError;
    }
  }

  throw lastError ?? new Error("Gemini call failed after retries");
}

export async function runPlanner(
  mission: string,
  context?: ReplanContext,
  signal?: AbortSignal
): Promise<PlanStep[]> {
  const result = await callGeminiJson<{ steps: PlanStep[] }>(
    PLANNER_SYSTEM,
    buildPlannerUserMessage(mission, context),
    signal
  );
  return result.steps ?? [];
}

export async function runExecutor(
  step: PlanStep,
  toolResults: TavilyResult[] | ConsensusPaper[] | undefined,
  signal?: AbortSignal
): Promise<StepResult> {
  return callGeminiJson<StepResult>(
    EXECUTOR_SYSTEM,
    buildExecutorUserMessage(step, toolResults),
    signal
  );
}

export async function runReflector(
  step: PlanStep,
  output: StepResult,
  signal?: AbortSignal
): Promise<ReflectionResult> {
  const result = await callGeminiJson<ReflectionResult>(
    REFLECTOR_SYSTEM,
    buildReflectorUserMessage(step, output),
    signal
  );
  return { ...result, step_id: step.step_id };
}

export async function runReporter(
  mission: string,
  stepResults: StepResult[],
  reflections: ReflectionResult[],
  signal?: AbortSignal
): Promise<FinalReportData> {
  return callGeminiJson<FinalReportData>(
    REPORTER_SYSTEM,
    buildReporterUserMessage(mission, stepResults, reflections),
    signal
  );
}

async function callTool(
  step: PlanStep,
  signal?: AbortSignal
): Promise<TavilyResult[] | ConsensusPaper[]> {
  const query = step.description;
  try {
    if (step.tool_to_use === "tavily") {
      return await searchTavily(query, 5, signal);
    }
    if (step.tool_to_use === "consensus") {
      return await searchConsensus(query, signal);
    }
  } catch (err) {
    console.warn(
      `[agent] Tool "${step.tool_to_use}" failed, continuing without results:`,
      err instanceof Error ? err.message : err
    );
    return [];
  }
  return [];
}

export function mergeRemainingSteps(
  currentPlan: PlanStep[],
  completedStep: PlanStep,
  newPlan: PlanStep[]
): PlanStep[] {
  const completedIndex = currentPlan.findIndex(
    (s) => s.step_id === completedStep.step_id
  );
  const completed = currentPlan.slice(0, completedIndex + 1);
  const completedIds = new Set(completed.map((s) => s.step_id));
  const remainingNew = newPlan.filter((s) => !completedIds.has(s.step_id));
  return [...completed, ...remainingNew];
}

export async function runAgentLoop(
  mission: string,
  emit: EmitFn,
  signal?: AbortSignal
): Promise<void> {
  let plan = await runPlanner(mission, undefined, signal);
  emit({ type: "plan", steps: plan, cycle: 0 });

  let replanCount = 0;
  const stepResults: StepResult[] = [];
  const reflections: ReflectionResult[] = [];
  const completedStepIds = new Set<string>();

  let stepIndex = 0;
  while (stepIndex < plan.length) {
    if (signal?.aborted) return;

    const step = plan[stepIndex];
    emit({
      type: "step_start",
      step_id: step.step_id,
      description: step.description,
      index: stepIndex + 1,
      total: plan.length,
    });

    let toolResults: TavilyResult[] | ConsensusPaper[] | undefined;

    if (step.tool_to_use !== "none") {
      emit({
        type: "tool_call",
        tool: step.tool_to_use,
        query: step.description,
        step_id: step.step_id,
      });

      toolResults = await callTool(step, signal);

      emit({
        type: "tool_result",
        tool: step.tool_to_use,
        step_id: step.step_id,
        results: toolResults,
      });
    }

    const result = await runExecutor(step, toolResults, signal);
    stepResults.push(result);
    emit({ type: "step_result", step_id: step.step_id, result });

    const reflection = await runReflector(step, result, signal);
    reflections.push(reflection);
    emit({ type: "reflection", step_id: step.step_id, reflection });

    completedStepIds.add(step.step_id);

    if (reflection.should_replan && replanCount < MAX_REPLAN_CYCLES) {
      const newPlan = await runPlanner(
        mission,
        {
          missing: reflection.what_is_missing,
          priorPlan: plan,
          completedStepIds: Array.from(completedStepIds),
        },
        signal
      );

      emit({
        type: "improvement",
        before: plan,
        after: newPlan,
        reason: reflection.replan_reason ?? reflection.what_is_missing,
      });

      replanCount += 1;
      emit({ type: "plan", steps: newPlan, cycle: replanCount });
      plan = mergeRemainingSteps(plan, step, newPlan);
    }

    stepIndex += 1;
  }

  const report = await runReporter(mission, stepResults, reflections, signal);
  emit({ type: "final_report", report });
}

export function createSSEStream(
  mission: string,
  signal?: AbortSignal
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      const emit = (event: AgentEvent) => {
        controller.enqueue(encoder.encode(formatSSE(event)));
      };

      try {
        await runAgentLoop(mission, emit, signal);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Unknown agent error";
        if (!signal?.aborted) {
          emit({ type: "error", message });
        }
      } finally {
        controller.close();
      }
    },
  });
}

"use client";

import { useEffect, useRef, useState } from "react";
import type { AgentEvent, PlanStep } from "@/lib/types";
import { safeStr } from "@/lib/safe-str";
import ReflectionCard from "./ReflectionCard";
import StepCard, { type StepStatus } from "./StepCard";
import ToolCallCard from "./ToolCallCard";

interface AgentTimelineProps {
  events: AgentEvent[];
}

function PlanTree({ steps, cycle }: { steps: PlanStep[]; cycle: number }) {
  const [open, setOpen] = useState(true);

  return (
    <details
      open={open}
      onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}
      className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-6 shadow-sm"
    >
      <summary className="cursor-pointer text-lg font-semibold text-emerald-400">
        Plan {cycle > 0 ? `(cycle ${cycle})` : ""} — {steps.length} steps
      </summary>
      <ol className="mt-4 space-y-3 pl-6 list-decimal list-outside text-emerald-500 font-mono-terminal">
        {steps.map((step) => (
          <li key={step.step_id} className="text-base text-zinc-300 font-sans">
            <span className="font-medium">{safeStr(step.description)}</span>
            <span className="ml-3 rounded bg-zinc-800/50 px-2 py-1 text-sm text-zinc-400 border border-zinc-700/50">
              {safeStr(step.tool_to_use)}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}

function ToolResultAccordion({
  tool,
  results,
}: {
  tool: "tavily" | "consensus";
  results: unknown;
}) {
  return (
    <details className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
      <summary className="cursor-pointer font-mono-terminal text-sm text-zinc-400 font-medium">
        {tool} results ({Array.isArray(results) ? results.length : 0} items)
      </summary>
      <pre className="mt-3 max-h-64 overflow-auto rounded bg-[#0a0a0f] p-4 text-sm text-zinc-400 border border-zinc-800/50">
        {JSON.stringify(results, null, 2)}
      </pre>
    </details>
  );
}

function ImprovementDiff({
  before,
  after,
  reason,
}: {
  before: PlanStep[];
  after: PlanStep[];
  reason: string;
}) {
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-6 shadow-sm">
      <p className="mb-2 text-base font-semibold text-amber-400">Plan Updated (Re-planning)</p>
      <p className="mb-4 text-sm text-zinc-300 italic">{safeStr(reason)}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg bg-zinc-900/50 p-4 border border-zinc-800/50">
          <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-500">Before</p>
          <ul className="space-y-2 text-sm text-zinc-400 list-decimal list-inside">
            {before.map((s) => (
              <li key={s.step_id}>
                {safeStr(s.description)}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg bg-emerald-900/10 p-4 border border-emerald-800/30">
          <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-emerald-500">After</p>
          <ul className="space-y-2 text-sm text-zinc-200 list-decimal list-inside">
            {after.map((s) => (
              <li key={s.step_id}>
                {safeStr(s.description)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function deriveStepStatuses(events: AgentEvent[]): Map<string, StepStatus> {
  const statuses = new Map<string, StepStatus>();
  for (const event of events) {
    if (event.type === "step_start") {
      statuses.set(event.step_id, "running");
    }
    if (event.type === "step_result") {
      statuses.set(event.step_id, "done");
    }
  }
  return statuses;
}

export default function AgentTimeline({ events }: AgentTimelineProps) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const stepStatuses = deriveStepStatuses(events);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [events.length]);

  if (events.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-800 py-16 text-center text-sm text-zinc-600">
        Agent timeline will appear here once a mission launches.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {events.map((event, i) => {
        switch (event.type) {
          case "plan":
            return (
              <PlanTree
                key={`plan-${event.cycle}-${i}`}
                steps={event.steps}
                cycle={event.cycle}
              />
            );
          case "step_start":
            return (
              <StepCard
                key={`step-${event.step_id}-${i}`}
                stepId={event.step_id}
                description={event.description}
                status={stepStatuses.get(event.step_id) ?? "running"}
              />
            );
          case "step_result":
            return (
              <StepCard
                key={`result-${event.step_id}-${i}`}
                stepId={event.step_id}
                description={`Step ${event.step_id} completed`}
                status="done"
                confidence={event.result.confidence}
                output={event.result.output}
              />
            );
          case "tool_call":
            return (
              <ToolCallCard
                key={`tool-${event.step_id}-${i}`}
                tool={event.tool}
                query={event.query}
              />
            );
          case "tool_result":
            return (
              <ToolResultAccordion
                key={`tool-result-${event.step_id}-${i}`}
                tool={event.tool}
                results={event.results}
              />
            );
          case "reflection":
            return (
              <ReflectionCard
                key={`reflection-${event.step_id}-${i}`}
                reflection={event.reflection}
              />
            );
          case "improvement":
            return (
              <ImprovementDiff
                key={`improvement-${i}`}
                before={event.before}
                after={event.after}
                reason={event.reason}
              />
            );
          case "error":
            return (
              <div
                key={`error-${i}`}
                className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300"
              >
                Error: {safeStr(event.message)}
              </div>
            );
          default:
            return null;
        }
      })}
      <div ref={bottomRef} />
    </div>
  );
}

"use client";

import type { AgentPhase } from "@/lib/types";

interface AgentStatusBarProps {
  phase: AgentPhase;
  elapsedSeconds: number;
  toolsUsed: number;
  avgQuality: number | null;
  currentStep?: { index: number; total: number };
}

const phaseLabels: Record<AgentPhase, string> = {
  idle: "Idle",
  planning: "Planning",
  executing: "Executing",
  reflecting: "Reflecting",
  reporting: "Generating Report",
  done: "Done",
};

export default function AgentStatusBar({
  phase,
  elapsedSeconds,
  toolsUsed,
  avgQuality,
  currentStep,
}: AgentStatusBarProps) {
  const phaseLabel =
    phase === "executing" && currentStep
      ? `Executing step ${currentStep.index} of ${currentStep.total}`
      : phaseLabels[phase];

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  return (
    <header className="sticky top-0 z-10 border-b border-zinc-800 bg-[#0a0a0f]/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="font-mono-terminal text-sm text-emerald-400">
            research-agent
          </span>
          <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
            {phaseLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-zinc-400">
          <span>
            Elapsed:{" "}
            <span className="font-mono-terminal text-zinc-200">
              {formatTime(elapsedSeconds)}
            </span>
          </span>
          <span>
            Tools:{" "}
            <span className="font-mono-terminal text-zinc-200">
              {toolsUsed}
            </span>
          </span>
          <div className="flex items-center gap-2">
            <span>Quality:</span>
            <div className="h-2 w-24 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full bg-emerald-500 transition-all duration-500"
                style={{
                  width: avgQuality != null ? `${(avgQuality / 10) * 100}%` : "0%",
                }}
              />
            </div>
            <span className="font-mono-terminal text-xs text-zinc-300">
              {avgQuality != null ? avgQuality.toFixed(1) : "—"}/10
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

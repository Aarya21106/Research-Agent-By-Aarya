"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AgentStatusBar from "@/components/AgentStatusBar";
import AgentTimeline from "@/components/AgentTimeline";
import FinalReport from "@/components/FinalReport";
import MissionInput from "@/components/MissionInput";
import { parseSSEChunk } from "@/lib/sse";
import type { AgentEvent, AgentPhase, FinalReportData } from "@/lib/types";

function derivePhase(
  events: AgentEvent[],
  isRunning: boolean
): AgentPhase {
  if (!isRunning && events.length === 0) return "idle";
  const last = events[events.length - 1];
  if (last?.type === "final_report") return "done";
  if (!isRunning) return "done";
  if (events.some((e) => e.type === "plan") && !events.some((e) => e.type === "step_start"))
    return "planning";
  const lastReflection = [...events].reverse().find((e) => e.type === "reflection");
  const lastStepStart = [...events].reverse().find((e) => e.type === "step_start");
  const lastStepResult = [...events].reverse().find((e) => e.type === "step_result");
  if (lastStepStart && !lastStepResult) return "executing";
  if (lastStepResult && lastReflection && lastReflection.step_id === lastStepResult.step_id)
    return "reflecting";
  if (events.some((e) => e.type === "step_result")) return "executing";
  return "planning";
}

export default function Home() {
  const [mission, setMission] = useState("");
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const phase = derivePhase(events, isRunning);

  const toolsUsed = useMemo(
    () => events.filter((e) => e.type === "tool_call").length,
    [events]
  );

  const qualityScores = useMemo(
    () =>
      events
        .filter((e): e is Extract<AgentEvent, { type: "reflection" }> => e.type === "reflection")
        .map((e) => e.reflection.quality_score),
    [events]
  );

  const avgQuality =
    qualityScores.length > 0
      ? qualityScores.reduce((a, b) => a + b, 0) / qualityScores.length
      : null;

  const finalReport: FinalReportData | null = useMemo(() => {
    const last = [...events].reverse().find((e) => e.type === "final_report");
    return last?.type === "final_report" ? last.report : null;
  }, [events]);

  const currentStep = useMemo(() => {
    const starts = events.filter((e) => e.type === "step_start");
    const last = starts[starts.length - 1];
    if (!last || last.type !== "step_start") return undefined;
    return { index: last.index, total: last.total };
  }, [events]);

  useEffect(() => {
    if (!isRunning || startedAt == null) return;
    const id = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [isRunning, startedAt]);

  const launchMission = useCallback(async () => {
    const trimmed = mission.trim();
    if (!trimmed || isRunning) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setEvents([]);
    setIsRunning(true);
    setStartedAt(Date.now());
    setElapsedSeconds(0);

    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mission: trimmed }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        setEvents([
          {
            type: "error",
            message: (err as { error?: string }).error ?? "Failed to start agent",
          },
        ]);
        setIsRunning(false);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        setEvents([{ type: "error", message: "No response stream" }]);
        setIsRunning(false);
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parsed = parseSSEChunk(buffer);
        buffer = parsed.remainder;

        if (parsed.events.length > 0) {
          setEvents((prev) => [...prev, ...parsed.events]);
        }
      }

      if (buffer.trim()) {
        const parsed = parseSSEChunk(`${buffer}\n\n`);
        if (parsed.events.length > 0) {
          setEvents((prev) => [...prev, ...parsed.events]);
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setEvents((prev) => [
          ...prev,
          {
            type: "error",
            message: err instanceof Error ? err.message : "Stream failed",
          },
        ]);
      }
    } finally {
      setIsRunning(false);
      abortRef.current = null;
    }
  }, [mission, isRunning]);

  const stopMission = useCallback(() => {
    abortRef.current?.abort();
    setIsRunning(false);
  }, []);

  return (
    <main className="min-h-screen print:bg-white print:text-black">
      <div className="print:hidden">
        <AgentStatusBar
          phase={phase}
          elapsedSeconds={elapsedSeconds}
          toolsUsed={toolsUsed}
          avgQuality={avgQuality}
          currentStep={currentStep}
        />
      </div>

      <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 print:p-0 print:space-y-0 print:max-w-none">
        <div className="text-center print:hidden">
          <h1 className="mb-2 text-2xl font-semibold tracking-tight text-zinc-100">
            Research AI Agent
          </h1>
          <p className="text-sm text-zinc-500">
            Plan → Execute → Reflect → Report
          </p>
        </div>

        <div className="print:hidden">
          <MissionInput
            mission={mission}
            onMissionChange={setMission}
            onLaunch={launchMission}
            onStop={stopMission}
            isRunning={isRunning}
          />
        </div>

        <div className="print:hidden">
          <AgentTimeline events={events} />
        </div>

        {finalReport && <FinalReport report={finalReport} />}
      </div>
    </main>
  );
}

"use client";

import { safeStr } from "@/lib/safe-str";

export type StepStatus = "pending" | "running" | "done";

interface StepCardProps {
  stepId: string;
  description: string;
  status: StepStatus;
  confidence?: number;
  output?: string;
}

const statusStyles: Record<StepStatus, string> = {
  pending: "bg-zinc-700 text-zinc-300",
  running: "bg-amber-500/20 text-amber-400 border border-amber-500/40 animate-pulse",
  done: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40",
};

export default function StepCard({
  stepId,
  description,
  status,
  confidence,
  output,
}: StepCardProps) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-[#12121a] p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="font-mono-terminal text-sm font-medium text-zinc-400">
          Step {stepId}
        </span>
        <span
          className={`rounded px-3 py-1 text-sm font-medium capitalize tracking-wide ${statusStyles[status]}`}
        >
          {status} {status === "running" && "..."}
        </span>
      </div>
      <p className="text-lg leading-relaxed text-zinc-100">{safeStr(description)}</p>
      {confidence != null && (
        <p className="mt-3 text-sm text-zinc-500">
          Confidence:{" "}
          <span className="font-mono-terminal text-emerald-400 font-medium">
            {(confidence * 100).toFixed(0)}%
          </span>
        </p>
      )}
      {output && (
        <div className="mt-4 rounded-md bg-zinc-900/50 p-4 border border-zinc-800/50">
          <p className="text-sm leading-relaxed text-zinc-300 whitespace-pre-wrap">
            {safeStr(output)}
          </p>
        </div>
      )}
    </div>
  );
}

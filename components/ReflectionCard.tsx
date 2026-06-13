"use client";

import { safeStr } from "@/lib/safe-str";
import type { ReflectionResult } from "@/lib/types";

interface ReflectionCardProps {
  reflection: ReflectionResult;
}

export default function ReflectionCard({ reflection }: ReflectionCardProps) {
  const qualityPercent = (reflection.quality_score / 10) * 100;

  return (
    <div className="rounded-xl border border-zinc-700 bg-[#12121a] p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-base font-semibold text-zinc-300">Reflection / Judging</span>
        {reflection.should_replan && (
          <span className="rounded px-3 py-1 text-sm font-medium bg-amber-500/20 text-amber-400 animate-pulse">
            Re-planning...
          </span>
        )}
      </div>

      <div className="space-y-4 text-base">
        <div className="bg-emerald-950/20 p-3 rounded-lg border border-emerald-900/30">
          <p className="mb-2 text-sm font-semibold tracking-wide text-emerald-400 uppercase">✓ What improved / Was Good</p>
          <p className="text-zinc-300 leading-relaxed">{safeStr(reflection.what_was_good)}</p>
        </div>
        <div className="bg-amber-950/20 p-3 rounded-lg border border-amber-900/30">
          <p className="mb-2 text-sm font-semibold tracking-wide text-amber-400 uppercase">⚠ What&apos;s missing / Needs Work</p>
          <p className="text-zinc-300 leading-relaxed">{safeStr(reflection.what_is_missing)}</p>
        </div>
        {reflection.improvement_made && (
          <p className="text-sm text-zinc-500 italic mt-2 border-l-2 border-zinc-700 pl-3">
            {safeStr(reflection.improvement_made)}
          </p>
        )}
      </div>

      <div className="mt-6">
        <div className="mb-2 flex justify-between text-sm text-zinc-400 font-medium">
          <span>Quality score</span>
          <span className="font-mono-terminal">
            {reflection.quality_score}/10
          </span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all"
            style={{ width: `${qualityPercent}%` }}
          />
        </div>
      </div>
    </div>
  );
}

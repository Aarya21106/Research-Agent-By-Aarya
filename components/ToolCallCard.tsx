"use client";

interface ToolCallCardProps {
  tool: "tavily" | "consensus";
  query: string;
}

import { safeStr } from "@/lib/safe-str";

export default function ToolCallCard({ tool, query }: ToolCallCardProps) {
  return (
    <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-4 py-3 font-mono-terminal text-sm text-zinc-400">
      <span className="text-zinc-600 animate-pulse">⚙</span> executing {tool}{" "}
      <span className="text-zinc-300">&quot;{safeStr(query)}&quot;</span>
    </div>
  );
}

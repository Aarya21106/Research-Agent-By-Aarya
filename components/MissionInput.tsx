"use client";

export const EXAMPLE_MISSIONS = [
  "Find novel ideas in brain tumor segmentation using transformers and analyze gaps in the literature",
  "Survey recent advances in protein folding with deep learning and identify underexplored directions",
  "Compare federated learning approaches for healthcare and highlight open research questions",
  "Analyze transformer architectures for time-series forecasting and suggest novel hybrid models",
];

interface MissionInputProps {
  mission: string;
  onMissionChange: (value: string) => void;
  onLaunch: () => void;
  onStop: () => void;
  isRunning: boolean;
}

export default function MissionInput({
  mission,
  onMissionChange,
  onLaunch,
  onStop,
  isRunning,
}: MissionInputProps) {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <textarea
        value={mission}
        onChange={(e) => onMissionChange(e.target.value)}
        disabled={isRunning}
        placeholder="Enter your research mission..."
        rows={4}
        className="w-full resize-none rounded-lg border border-zinc-800 bg-[#12121a] px-4 py-3 text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/50 focus:outline-none focus:ring-1 focus:ring-emerald-500/30 disabled:opacity-60"
      />

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onLaunch}
          disabled={isRunning || !mission.trim()}
          className={`rounded-lg bg-emerald-600 px-6 py-2.5 font-medium text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 ${
            isRunning ? "animate-pulse-glow" : ""
          }`}
        >
          {isRunning ? "Mission Running..." : "Launch Mission"}
        </button>
        {isRunning && (
          <button
            type="button"
            onClick={onStop}
            className="rounded-lg border border-red-500/50 px-6 py-2.5 font-medium text-red-400 transition hover:bg-red-500/10"
          >
            Stop Mission
          </button>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-xs uppercase tracking-wider text-zinc-500">
          Example missions
        </p>
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_MISSIONS.map((example) => (
            <button
              key={example}
              type="button"
              disabled={isRunning}
              onClick={() => onMissionChange(example)}
              className="rounded-full border border-zinc-800 bg-zinc-900/50 px-3 py-1.5 text-left text-xs text-zinc-400 transition hover:border-emerald-500/30 hover:text-zinc-200 disabled:opacity-50"
            >
              {example.length > 60 ? `${example.slice(0, 60)}…` : example}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

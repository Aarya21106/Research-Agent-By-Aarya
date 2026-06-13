import type { AgentEvent } from "./types";

export function formatSSE(data: unknown): string {
  return `data: ${JSON.stringify(data)}\n\n`;
}

export interface ParsedSSE {
  events: AgentEvent[];
  remainder: string;
}

export function parseSSEChunk(buffer: string): ParsedSSE {
  const events: AgentEvent[] = [];
  const parts = buffer.split("\n\n");
  const remainder = parts.pop() ?? "";

  for (const part of parts) {
    const lines = part.split("\n");
    for (const line of lines) {
      if (line.startsWith("data: ")) {
        try {
          events.push(JSON.parse(line.slice(6)) as AgentEvent);
        } catch {
          // skip malformed chunks
        }
      }
    }
  }

  return { events, remainder };
}

import type { ConsensusPaper, NoveltyFlags } from "./types";

const MCP_URL = "https://mcp.consensus.app/mcp";
const PROTOCOL_VERSION = "2024-11-05";

let sessionId: string | null = null;
let requestId = 1;

function nextId(): number {
  return requestId++;
}

function buildHeaders(session?: string | null): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };

  const apiKey = process.env.CONSENSUS_API_KEY;
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  if (session) {
    headers["Mcp-Session-Id"] = session;
  }

  return headers;
}

async function mcpRequest(
  body: Record<string, unknown>,
  signal?: AbortSignal,
  session?: string | null
): Promise<{ data: unknown; sessionId: string | null }> {
  const response = await fetch(MCP_URL, {
    method: "POST",
    headers: buildHeaders(session),
    body: JSON.stringify(body),
    signal,
  });

  const newSession =
    response.headers.get("Mcp-Session-Id") ??
    response.headers.get("mcp-session-id") ??
    session ??
    null;

  if (response.status === 429) {
    await new Promise((r) => setTimeout(r, 2000));
    const retry = await fetch(MCP_URL, {
      method: "POST",
      headers: buildHeaders(session),
      body: JSON.stringify(body),
      signal,
    });
    const retrySession =
      retry.headers.get("Mcp-Session-Id") ??
      retry.headers.get("mcp-session-id") ??
      newSession;
    const retryText = await retry.text();
    return { data: parseMcpResponse(retryText), sessionId: retrySession };
  }

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Consensus MCP error: ${response.status} ${text}`);
  }

  const text = await response.text();
  return { data: parseMcpResponse(text), sessionId: newSession };
}

function parseMcpResponse(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("event:") || trimmed.includes("\ndata:")) {
    const dataLines = trimmed
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trim());
    if (dataLines.length > 0) {
      return JSON.parse(dataLines[dataLines.length - 1]);
    }
  }

  return JSON.parse(trimmed);
}

async function ensureSession(signal?: AbortSignal): Promise<string | null> {
  if (sessionId) return sessionId;

  const init = await mcpRequest(
    {
      jsonrpc: "2.0",
      id: nextId(),
      method: "initialize",
      params: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: {},
        clientInfo: { name: "research-agent", version: "1.0.0" },
      },
    },
    signal
  );

  sessionId = init.sessionId;

  await mcpRequest(
    {
      jsonrpc: "2.0",
      method: "notifications/initialized",
      params: {},
    },
    signal,
    sessionId
  );

  return sessionId;
}

function deriveNoveltyFlags(paper: {
  year?: number;
  citation_count?: number;
  study_type?: string;
}): NoveltyFlags {
  const currentYear = new Date().getFullYear();
  return {
    is_recent: paper.year ? paper.year >= currentYear - 3 : undefined,
    high_citations: paper.citation_count ? paper.citation_count >= 50 : undefined,
    human_study: paper.study_type
      ? /human|rct|clinical/i.test(paper.study_type)
      : undefined,
    peer_reviewed: true,
  };
}

function mapPaper(raw: Record<string, unknown>): ConsensusPaper {
  const authors = Array.isArray(raw.authors)
    ? (raw.authors as string[])
    : typeof raw.authors === "string"
      ? [raw.authors]
      : [];

  const paper = {
    title: String(raw.title ?? "Untitled"),
    authors,
    year: Number(raw.year ?? 0),
    abstract: String(raw.abstract ?? raw.text ?? ""),
    url: String(raw.url ?? ""),
    citation_count:
      raw.citation_count != null ? Number(raw.citation_count) : undefined,
    study_type: raw.study_type ? String(raw.study_type) : undefined,
    takeaway: raw.takeaway ? String(raw.takeaway) : undefined,
    novelty_flags: deriveNoveltyFlags({
      year: raw.year != null ? Number(raw.year) : undefined,
      citation_count:
        raw.citation_count != null ? Number(raw.citation_count) : undefined,
      study_type: raw.study_type ? String(raw.study_type) : undefined,
    }),
  };

  return paper;
}

export async function searchConsensus(
  query: string,
  signal?: AbortSignal
): Promise<ConsensusPaper[]> {
  const sid = await ensureSession(signal);

  const { data } = await mcpRequest(
    {
      jsonrpc: "2.0",
      id: nextId(),
      method: "tools/call",
      params: {
        name: "search",
        arguments: { query },
      },
    },
    signal,
    sid
  );

  const result = data as {
    result?: {
      content?: Array<{ type?: string; text?: string }>;
      structuredContent?: { papers?: unknown[] };
    };
    error?: { message?: string };
  };

  if (result?.error) {
    throw new Error(result.error.message ?? "Consensus search failed");
  }

  let papers: unknown[] = [];

  if (result?.result?.structuredContent?.papers) {
    papers = result.result.structuredContent.papers;
  } else if (result?.result?.content?.[0]?.text) {
    try {
      const parsed = JSON.parse(result.result.content[0].text) as {
        papers?: unknown[];
      };
      papers = parsed.papers ?? [];
    } catch {
      papers = [];
    }
  }

  return papers.map((p) => mapPaper(p as Record<string, unknown>));
}

export function resetConsensusSession(): void {
  sessionId = null;
  requestId = 1;
}

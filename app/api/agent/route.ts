import { NextRequest } from "next/server";
import { createSSEStream } from "@/lib/agent-loop";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!process.env.GEMINI_API_KEY) {
    return Response.json(
      { error: "GEMINI_API_KEY is not configured" },
      { status: 500 }
    );
  }

  if (!process.env.TAVILY_API_KEY) {
    return Response.json(
      { error: "TAVILY_API_KEY is not configured" },
      { status: 500 }
    );
  }

  let body: { mission?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const mission = body.mission?.trim();
  if (!mission) {
    return Response.json({ error: "mission is required" }, { status: 400 });
  }

  const stream = createSSEStream(mission, request.signal);

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

import { NextRequest } from "next/server";
import { searchConsensus } from "@/lib/consensus";

export async function POST(request: NextRequest) {
  let body: { query?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const query = body.query?.trim();
  if (!query) {
    return Response.json({ error: "query is required" }, { status: 400 });
  }

  try {
    const papers = await searchConsensus(query, request.signal);
    return Response.json({ papers });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Consensus search failed";
    return Response.json({ error: message }, { status: 500 });
  }
}

import { NextRequest } from "next/server";
import { searchTavily } from "@/lib/tavily";

export async function POST(request: NextRequest) {
  let body: { query?: string; max_results?: number };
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
    const results = await searchTavily(
      query,
      body.max_results ?? 5,
      request.signal
    );
    return Response.json({ results });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tavily search failed";
    return Response.json({ error: message }, { status: 500 });
  }
}

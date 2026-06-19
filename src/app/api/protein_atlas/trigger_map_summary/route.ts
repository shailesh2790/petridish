import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://localhost:8000";

export async function GET(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const upstream = await fetch(`${FASTAPI_URL}/protein_atlas/trigger_map_summary`, {
      headers: { ...(auth ? { Authorization: auth } : {}) },
    });
    const text = await upstream.text();
    try {
      return NextResponse.json(JSON.parse(text), { status: upstream.status });
    } catch {
      return NextResponse.json({ error: `Backend non-JSON: ${text.slice(0, 100)}` }, { status: 503 });
    }
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "error" }, { status: 503 });
  }
}

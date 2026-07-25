import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://localhost:8000";

export async function GET(request: NextRequest, { params }: { params: { trace_id: string } }) {
  try {
    const auth = request.headers.get("authorization");
    const upstream = await fetch(`${FASTAPI_URL}/trace/${encodeURIComponent(params.trace_id)}`, {
      headers: { ...(auth ? { Authorization: auth } : {}) },
    });
    const text = await upstream.text();
    try { return NextResponse.json(JSON.parse(text), { status: upstream.status }); }
    catch { return NextResponse.json({ error: `Backend non-JSON: ${text.slice(0, 200)}` }, { status: 503 }); }
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "error" }, { status: 503 });
  }
}

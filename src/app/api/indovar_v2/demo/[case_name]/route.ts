import { NextRequest, NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://localhost:8000";

export async function POST(request: NextRequest, { params }: { params: { case_name: string } }) {
  try {
    const { searchParams } = new URL(request.url);
    const skipLive = searchParams.get("skip_live_apis") ?? "true";
    const auth = request.headers.get("authorization");
    const upstream = await fetch(
      `${FASTAPI_URL}/indovar_v2/demo/${encodeURIComponent(params.case_name)}?skip_live_apis=${skipLive}`,
      { method: "POST", headers: { ...(auth ? { Authorization: auth } : {}) } }
    );
    const text = await upstream.text();
    try { return NextResponse.json(JSON.parse(text), { status: upstream.status }); }
    catch { return NextResponse.json({ error: `Backend non-JSON: ${text.slice(0, 200)}` }, { status: 503 }); }
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "error" }, { status: 503 });
  }
}

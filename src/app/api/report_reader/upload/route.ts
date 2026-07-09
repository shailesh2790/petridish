import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
// Larger body cap for genomic file uploads
export const maxDuration = 60;

const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://localhost:8000";

export async function POST(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const form = await request.formData();
    const upstream = await fetch(`${FASTAPI_URL}/report_reader/upload`, {
      method: "POST",
      headers: { ...(auth ? { Authorization: auth } : {}) },
      body: form,
    });
    const text = await upstream.text();
    try {
      return NextResponse.json(JSON.parse(text), { status: upstream.status });
    } catch {
      return NextResponse.json({ error: `Backend non-JSON: ${text.slice(0, 200)}` }, { status: 503 });
    }
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "error" }, { status: 503 });
  }
}

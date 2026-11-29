import { NextRequest, NextResponse } from "next/server"

const ALLOWED_HOST_SUFFIXES = [
  "cdninstagram.com",
  "fbcdn.net",
  "rapidcdn.app",
  "instagram.com",
]

function isAllowedHost(rawUrl: string): boolean {
  try {
    const { protocol, hostname } = new URL(rawUrl)
    if (protocol !== "https:" && protocol !== "http:") return false
    const lower = hostname.toLowerCase()
    return ALLOWED_HOST_SUFFIXES.some((suffix) => lower === suffix || lower.endsWith(`.${suffix}`))
  } catch {
    return false
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const targetUrl = searchParams.get("url")?.trim()

  if (!targetUrl || !isAllowedHost(targetUrl)) {
    return NextResponse.json({ error: "URL media tidak valid atau tidak diizinkan." }, { status: 400 })
  }

  try {
    const upstreamHeaders: HeadersInit = {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Referer: "https://www.instagram.com/",
    }

    const range = request.headers.get("range")
    if (range) {
      upstreamHeaders["Range"] = range
    }

    const upstream = await fetch(targetUrl, {
      headers: upstreamHeaders,
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    })

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json({ error: `Gagal memuat media (${upstream.status}).` }, { status: upstream.status })
    }

    const headers = new Headers()
    const passthrough = ["content-type", "content-length", "content-range", "accept-ranges"]
    for (const key of passthrough) {
      const value = upstream.headers.get(key)
      if (value) headers.set(key, value)
    }
    headers.set("Cache-Control", "public, max-age=3600")

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers,
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mem-proxy media." },
      { status: 502 },
    )
  }
}

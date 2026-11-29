import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const targetUrl = searchParams.get("url")?.trim()
  const platform = searchParams.get("platform")?.trim()

  if (!targetUrl || !platform) {
    return NextResponse.json({ error: "Parameter url dan platform wajib diisi." }, { status: 400 })
  }

  let endpoints: string[] = []
  if (platform === "TikTok") {
    endpoints = [`https://www.tikwm.com/api/?url=${encodeURIComponent(targetUrl)}`]
  } else if (platform === "Instagram" || platform === "Facebook") {
    endpoints = [
      `https://intsaappi.vercel.app/igdl?url=${encodeURIComponent(targetUrl)}`,
      `https://cors-sigma-beryl.vercel.app/igdl?url=${encodeURIComponent(targetUrl)}`,
    ]
  } else {
    return NextResponse.json({ error: "Platform tidak didukung." }, { status: 400 })
  }

  let lastError = "Gagal menghubungi server media."

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        headers: {
          Accept: "application/json",
          "User-Agent": "Mozilla/5.0",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      })

      const text = await response.text()
      let data: any
      try {
        data = JSON.parse(text)
      } catch {
        lastError = `Respons tidak valid dari upstream (${response.status}).`
        continue
      }

      if (platform === "TikTok") {
        if (data?.data) {
          return NextResponse.json(data)
        }
        lastError = data?.msg || "Media TikTok tidak ditemukan."
        continue
      }

      if (data?.url?.status !== false && data?.url?.data?.length > 0) {
        return NextResponse.json(data)
      }

      lastError = data?.url?.msg || "Media tidak ditemukan pada tautan ini."
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Koneksi ke server media gagal."
    }
  }

  return NextResponse.json({ error: lastError }, { status: 502 })
}

import { NextRequest, NextResponse } from "next/server"

const IG_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"

function normalizeUrl(rawUrl: string, platform: string): string {
  if (platform !== "Instagram") return rawUrl
  try {
    const parsed = new URL(rawUrl)
    const cleanPath = parsed.pathname.replace(/^\/reels\//i, "/reel/")
    return `${parsed.origin}${cleanPath}`
  } catch {
    return rawUrl
  }
}

function extractInstagramShortcode(rawUrl: string): string | null {
  const match = rawUrl.match(/instagram\.com\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i)
  return match ? match[1] : null
}

function shortcodeToMediaId(shortcode: string): string {
  let mediaId = BigInt(0)
  for (const ch of shortcode) {
    const idx = IG_ALPHABET.indexOf(ch)
    if (idx === -1) throw new Error("Shortcode Instagram tidak valid.")
    mediaId = mediaId * BigInt(64) + BigInt(idx)
  }
  return mediaId.toString()
}

function wrapProxy(mediaUrl: string): string {
  if (!mediaUrl) return ""
  return `/api/proxy?url=${encodeURIComponent(mediaUrl)}`
}

async function fetchWithCookieJar(startUrl: string, initialCookies: Record<string, string>, headers: Record<string, string>) {
  const cookies = new Map<string, string>(Object.entries(initialCookies))
  let currentUrl = startUrl

  for (let hop = 0; hop < 6; hop++) {
    const cookieHeader = Array.from(cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ")

    const response = await fetch(currentUrl, {
      redirect: "manual",
      headers: {
        ...headers,
        Cookie: cookieHeader,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    })

    const setCookies = response.headers.getSetCookie?.() || []
    for (const raw of setCookies) {
      const pair = raw.split(";")[0]
      const eq = pair.indexOf("=")
      if (eq > 0) {
        const name = pair.slice(0, eq).trim()
        const value = pair.slice(eq + 1).trim()
        if (value) cookies.set(name, value)
      }
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location")
      if (!location) return response
      currentUrl = new URL(location, currentUrl).toString()
      continue
    }

    return response
  }

  throw new Error("Terlalu banyak redirect dari Instagram.")
}

async function fetchInstagramDirect(targetUrl: string, sessionId: string) {
  const shortcode = extractInstagramShortcode(targetUrl)
  if (!shortcode) {
    throw new Error("Tautan Instagram tidak valid. Gunakan tautan /p/, /reel/, atau /reels/.")
  }

  const mediaId = shortcodeToMediaId(shortcode)
  const response = await fetchWithCookieJar(
    `https://www.instagram.com/api/v1/media/${mediaId}/info/`,
    { sessionid: sessionId },
    {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "X-IG-App-ID": "936619743392459",
      Referer: `https://www.instagram.com/reel/${shortcode}/`,
      Accept: "*/*",
    },
  )

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Sesi Instagram (INSTALOADER_SESSIONID) tidak valid atau kedaluwarsa.")
    }
    throw new Error(`Instagram mengembalikan status ${response.status}.`)
  }

  const payload = await response.json()
  const itemsRaw = payload?.items
  if (!Array.isArray(itemsRaw) || itemsRaw.length === 0) {
    throw new Error("Postingan atau Reel Instagram tidak ditemukan.")
  }

  const item = itemsRaw[0]
  const results: Array<{ url: string; thumbnail: string; type: "image" | "video" }> = []

  if (Array.isArray(item.carousel_media) && item.carousel_media.length > 0) {
    for (const node of item.carousel_media) {
      const vids = node?.video_versions || []
      const imgs = node?.image_versions2?.candidates || []
      const thumb = imgs[0]?.url || ""
      if (vids[0]?.url) {
        results.push({ url: wrapProxy(vids[0].url), thumbnail: wrapProxy(thumb), type: "video" })
      } else if (thumb) {
        results.push({ url: wrapProxy(thumb), thumbnail: wrapProxy(thumb), type: "image" })
      }
    }
  } else {
    const vids = item?.video_versions || []
    const imgs = item?.image_versions2?.candidates || []
    const thumb = imgs[0]?.url || ""
    if (vids[0]?.url) {
      results.push({ url: wrapProxy(vids[0].url), thumbnail: wrapProxy(thumb), type: "video" })
    } else if (thumb) {
      results.push({ url: wrapProxy(thumb), thumbnail: wrapProxy(thumb), type: "image" })
    }
  }

  if (results.length === 0) {
    throw new Error("Tidak ada media yang ditemukan pada postingan ini.")
  }

  const captionText: string = (item?.caption?.text || "").trim()
  const firstLine = captionText ? captionText.split(/\r?\n/)[0] : ""
  const owner: string = item?.user?.username || "instagram"
  const title = firstLine ? firstLine.slice(0, 120) : `Instagram @${owner}`

  return {
    title,
    url: {
      status: true,
      data: results,
    },
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const rawUrl = searchParams.get("url")?.trim()
  const platform = searchParams.get("platform")?.trim()

  if (!rawUrl || !platform) {
    return NextResponse.json({ error: "Parameter url dan platform wajib diisi." }, { status: 400 })
  }

  const targetUrl = normalizeUrl(rawUrl, platform)

  if (platform === "Instagram") {
    const sessionId = process.env.INSTALOADER_SESSIONID?.trim()
    let directError = ""

    if (sessionId) {
      try {
        const result = await fetchInstagramDirect(targetUrl, sessionId)
        return NextResponse.json(result)
      } catch (err) {
        directError = err instanceof Error ? err.message : "Gagal mengambil data Instagram."
      }
    } else {
      directError = "INSTALOADER_SESSIONID belum diset di environment variable."
    }

    // Fallback to intsaappi if sessionid is missing or fails
    try {
      const fallbackUrl = `https://intsaappi.vercel.app/igdl?url=${encodeURIComponent(targetUrl)}`
      const response = await fetch(fallbackUrl, {
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      })
      const text = await response.text()
      if (!text.includes("FUNCTION_INVOCATION_TIMEOUT")) {
        const data = JSON.parse(text)
        if (data?.url?.status !== false && data?.url?.data?.length > 0) {
          return NextResponse.json(data)
        }
      }
    } catch {
      // Keep direct error message
    }

    return NextResponse.json({ error: directError }, { status: 502 })
  }

  let endpoints: string[] = []
  if (platform === "TikTok") {
    endpoints = [`https://www.tikwm.com/api/?url=${encodeURIComponent(targetUrl)}`]
  } else if (platform === "Facebook") {
    endpoints = [
      `https://intsaappi.vercel.app/igdl?url=${encodeURIComponent(targetUrl)}`,
      `https://cors-sigma-beryl.vercel.app/igdl?url=${encodeURIComponent(targetUrl)}`,
    ]
  } else {
    return NextResponse.json({ error: "Platform tidak didukung." }, { status: 400 })
  }

  let lastError = "Server sumber sedang sibuk atau timeout. Coba tekan Ambil Media sekali lagi."

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      })

      const text = await response.text()
      if (text.includes("FUNCTION_INVOCATION_TIMEOUT")) {
        lastError = "Server pengunduh sedang timeout. Coba tekan Ambil Media sekali lagi."
        continue
      }

      let data: any
      try {
        data = JSON.parse(text)
      } catch {
        lastError = `Respons tidak valid dari server (${response.status}). Coba ulangi lagi.`
        continue
      }

      if (platform === "TikTok") {
        if (data?.data) {
          return NextResponse.json(data)
        }
        lastError = data?.msg || "Media TikTok tidak ditemukan atau bersifat privat."
        continue
      }

      if (data?.url?.status !== false && data?.url?.data?.length > 0) {
        return NextResponse.json(data)
      }

      lastError = data?.url?.msg || "Media tidak ditemukan. Pastikan postingan bersifat publik."
    } catch (err) {
      lastError =
        err instanceof Error && err.name === "TimeoutError"
          ? "Koneksi ke server pengunduh timeout. Coba tekan Ambil Media sekali lagi."
          : "Gagal menghubungi server pengunduh. Coba ulangi beberapa saat lagi."
    }
  }

  return NextResponse.json({ error: lastError }, { status: 502 })
}

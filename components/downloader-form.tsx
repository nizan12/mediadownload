"use client"

import type React from "react"
import { useState, useRef, useEffect } from "react"
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  Moon,
  Music,
  Pause,
  Play,
  Share2,
  Sun,
  Trash2,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"

type Platform = "TikTok" | "Instagram" | "Facebook"

interface MediaResult {
  type: string
  url: string
  thumbnail?: string
  title?: string
  music?: string
  images?: string[]
  videos?: Array<{ url: string; resolution?: string }>
  mixedMedia?: Array<{ url: string; type?: "image" | "video"; thumbnail?: string }>
}

interface ItemStatus {
  tone: "loading" | "success" | "error"
  text: string
  fallbackUrl?: string
}

interface DownloadEntry {
  id: string
  sourceUrl: string
  platform: Platform
  timestamp: Date
  media: MediaResult
  status?: ItemStatus
}

function detectPlatform(rawUrl: string): Platform | null {
  const lower = rawUrl.toLowerCase()
  if (lower.includes("tiktok.com")) return "TikTok"
  if (lower.includes("instagram.com")) return "Instagram"
  if (lower.includes("facebook.com") || lower.includes("fb.watch")) return "Facebook"
  return null
}

function extractAccountName(url: string): string {
  try {
    if (url.includes("tiktok.com")) {
      const match = url.match(/@([^/]+)/)
      return match ? match[1] : "tiktok_user"
    }
    if (url.includes("instagram.com")) {
      const match = url.match(/instagram\.com\/([^/?]+)/)
      return match ? match[1] : "instagram_user"
    }
    if (url.includes("facebook.com")) {
      const match = url.match(/facebook\.com\/([^/?]+)/)
      return match ? match[1] : "facebook_user"
    }
    return "social_media_user"
  } catch {
    return "social_media_user"
  }
}

function detectMediaType(url: string): Promise<"image" | "video"> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve("image")
    img.onerror = () => resolve("video")
    img.src = url
  })
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
}

function formatSeconds(time: number): string {
  if (!Number.isFinite(time) || time < 0) return "0:00"
  const minutes = Math.floor(time / 60)
  const seconds = Math.floor(time % 60)
  return `${minutes}:${seconds.toString().padStart(2, "0")}`
}

function AudioPlayer({
  audioUrl,
  title,
  onDownload,
}: {
  audioUrl: string
  title?: string
  onDownload: () => void
}) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const audioRef = useRef<HTMLAudioElement>(null)

  const togglePlay = () => {
    if (!audioRef.current) return
    if (isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
    } else {
      audioRef.current.play().catch(() => setIsPlaying(false))
      setIsPlaying(true)
    }
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number.parseFloat(e.target.value)
    if (audioRef.current) {
      audioRef.current.currentTime = time
      setCurrentTime(time)
    }
  }

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0

  return (
    <div className="rounded-md border border-border bg-muted/40 p-3">
      <div className="flex items-center gap-3">
        <Button
          type="button"
          size="icon"
          variant="secondary"
          className="h-11 w-11 shrink-0 rounded-md"
          onClick={togglePlay}
          aria-label={isPlaying ? "Jeda audio" : "Putar audio"}
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>

        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-foreground">{title || "Audio latar"}</p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground">{formatSeconds(currentTime)}</span>
            <input
              type="range"
              min="0"
              max={duration || 0}
              value={currentTime}
              onChange={handleSeek}
              aria-label="Posisi pemutaran audio"
              className="h-1.5 flex-1 appearance-none rounded-sm bg-border"
              style={{
                background: `linear-gradient(to right, hsl(var(--primary)) 0%, hsl(var(--primary)) ${progress}%, hsl(var(--border)) ${progress}%, hsl(var(--border)) 100%)`,
              }}
            />
            <span className="font-mono text-xs text-muted-foreground">{formatSeconds(duration)}</span>
          </div>
        </div>

        <Button
          type="button"
          size="icon"
          variant="outline"
          className="h-11 w-11 shrink-0 rounded-md"
          onClick={onDownload}
          aria-label="Unduh file audio"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      <audio
        ref={audioRef}
        src={audioUrl}
        onTimeUpdate={() => {
          if (audioRef.current) setCurrentTime(audioRef.current.currentTime)
        }}
        onLoadedMetadata={() => {
          if (audioRef.current) setDuration(audioRef.current.duration)
        }}
        onEnded={() => setIsPlaying(false)}
        preload="metadata"
      />
    </div>
  )
}

function MediaItem({
  url,
  thumbnail,
  onTypeDetected,
  index,
  onDownload,
  onShare,
}: {
  url: string
  thumbnail?: string
  onTypeDetected: (type: "image" | "video", index: number) => void
  index: number
  onDownload: (fileUrl: string, mediaType: "image" | "video") => void
  onShare: (fileUrl: string, mediaType: "image" | "video") => void
}) {
  const [mediaType, setMediaType] = useState<"loading" | "image" | "video">("loading")
  const [isImageLoaded, setIsImageLoaded] = useState(false)

  useEffect(() => {
    let active = true
    const img = new Image()
    img.onload = () => {
      if (!active) return
      setMediaType("image")
      setIsImageLoaded(true)
      onTypeDetected("image", index)
    }
    img.onerror = () => {
      if (!active) return
      setMediaType("video")
      onTypeDetected("video", index)
    }
    img.src = url
    return () => {
      active = false
    }
  }, [url, index, onTypeDetected])

  return (
    <div className="relative aspect-square w-full overflow-hidden bg-muted">
      {mediaType === "loading" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
          <span className="text-xs">Memeriksa jenis media...</span>
        </div>
      )}

      {mediaType === "image" && (
        <img
          src={url || "/placeholder.svg"}
          alt={`Pratinjau gambar ${index + 1}`}
          width={600}
          height={600}
          className={`h-full w-full object-cover transition-opacity duration-200 ${
            isImageLoaded ? "opacity-100" : "opacity-0"
          }`}
          onLoad={() => setIsImageLoaded(true)}
        />
      )}

      {mediaType === "video" && (
        <video
          controls
          className="h-full w-full object-cover"
          poster={thumbnail}
          preload="metadata"
          width={600}
          height={600}
        >
          <source src={url} type="video/mp4" />
          Browser tidak mendukung pemutaran video.
        </video>
      )}

      {mediaType !== "loading" && (
        <div className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded bg-neutral-950/80 px-2 py-1 text-xs font-medium text-white">
          {mediaType === "video" ? (
            <>
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Video</span>
            </>
          ) : (
            <>
              <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Gambar</span>
            </>
          )}
        </div>
      )}

      {mediaType !== "loading" && (
        <div className="absolute bottom-2.5 right-2.5 flex gap-1.5">
          <Button
            type="button"
            size="icon"
            variant="secondary"
            className="h-11 w-11 rounded-md border-0 bg-neutral-950/80 text-white hover:bg-neutral-950"
            onClick={(e) => {
              e.stopPropagation()
              onShare(url, mediaType)
            }}
            aria-label={`Bagikan ${mediaType === "video" ? "video" : "gambar"} ${index + 1}`}
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="secondary"
            className="h-11 w-11 rounded-md border-0 bg-neutral-950/80 text-white hover:bg-neutral-950"
            onClick={(e) => {
              e.stopPropagation()
              onDownload(url, mediaType)
            }}
            aria-label={`Unduh ${mediaType === "video" ? "video" : "gambar"} ${index + 1}`}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  )
}

function MediaCarousel({
  mediaItems,
  onDownload,
  onShare,
}: {
  mediaItems: Array<{ url: string; type?: "image" | "video"; thumbnail?: string }>
  onDownload: (fileUrl: string, mediaType: "image" | "video") => void
  onShare: (fileUrl: string, mediaType: "image" | "video") => void
}) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [detectedTypes, setDetectedTypes] = useState<Array<"image" | "video" | undefined>>(
    mediaItems.map((item) => item.type),
  )
  const carouselRef = useRef<HTMLDivElement>(null)

  const handleTypeDetected = useRef((type: "image" | "video", index: number) => {
    setDetectedTypes((prev) => {
      if (prev[index] === type) return prev
      const next = [...prev]
      next[index] = type
      return next
    })
  }).current

  const scrollToIndex = (index: number) => {
    if (carouselRef.current) {
      carouselRef.current.scrollTo({
        left: index * carouselRef.current.offsetWidth,
        behavior: "smooth",
      })
    }
    setCurrentIndex(index)
  }

  const handleScroll = () => {
    if (!carouselRef.current || carouselRef.current.offsetWidth === 0) return
    const nextIndex = Math.round(carouselRef.current.scrollLeft / carouselRef.current.offsetWidth)
    setCurrentIndex(nextIndex)
  }

  return (
    <div className="relative w-full">
      <div
        ref={carouselRef}
        className="scrollbar-hide flex snap-x snap-mandatory overflow-x-auto rounded-md border border-border"
        onScroll={handleScroll}
      >
        {mediaItems.map((media, index) => (
          <div key={`${media.url}-${index}`} className="w-full shrink-0 snap-start">
            <MediaItem
              url={media.url}
              thumbnail={media.thumbnail}
              onTypeDetected={handleTypeDetected}
              index={index}
              onDownload={onDownload}
              onShare={onShare}
            />
          </div>
        ))}
      </div>

      {mediaItems.length > 1 && (
        <>
          <div className="pointer-events-none absolute right-2.5 top-2.5 rounded bg-neutral-950/80 px-2 py-1 font-mono text-xs text-white">
            {currentIndex + 1}/{mediaItems.length}
          </div>

          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="absolute left-2 top-1/2 h-11 w-11 -translate-y-1/2 rounded-md border-0 bg-neutral-950/80 text-white hover:bg-neutral-950"
            onClick={() => scrollToIndex(currentIndex > 0 ? currentIndex - 1 : mediaItems.length - 1)}
            aria-label="Slide sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="absolute right-2 top-1/2 h-11 w-11 -translate-y-1/2 rounded-md border-0 bg-neutral-950/80 text-white hover:bg-neutral-950"
            onClick={() => scrollToIndex(currentIndex < mediaItems.length - 1 ? currentIndex + 1 : 0)}
            aria-label="Slide berikutnya"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>

          <div className="mt-1 flex flex-wrap justify-center gap-1" role="tablist" aria-label="Pilih slide">
            {mediaItems.map((_, index) => (
              <button
                key={index}
                type="button"
                role="tab"
                aria-selected={index === currentIndex}
                aria-label={`Slide ${index + 1}${detectedTypes[index] ? ` (${detectedTypes[index]})` : ""}`}
                onClick={() => scrollToIndex(index)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md hover:bg-muted/60"
              >
                <span
                  className={`block h-2 rounded-sm transition-all ${
                    index === currentIndex ? "w-6 bg-primary" : "w-2 bg-border"
                  }`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function ImageCarousel({
  images,
  title,
  onDownload,
  onShare,
}: {
  images: string[]
  title?: string
  onDownload: (imgUrl: string) => void
  onShare: (imgUrl: string) => void
}) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const carouselRef = useRef<HTMLDivElement>(null)

  const scrollToIndex = (index: number) => {
    if (carouselRef.current) {
      carouselRef.current.scrollTo({
        left: index * carouselRef.current.offsetWidth,
        behavior: "smooth",
      })
    }
    setCurrentIndex(index)
  }

  const handleScroll = () => {
    if (!carouselRef.current || carouselRef.current.offsetWidth === 0) return
    const nextIndex = Math.round(carouselRef.current.scrollLeft / carouselRef.current.offsetWidth)
    setCurrentIndex(nextIndex)
  }

  return (
    <div className="relative w-full">
      <div
        ref={carouselRef}
        className="scrollbar-hide flex snap-x snap-mandatory overflow-x-auto rounded-md border border-border"
        onScroll={handleScroll}
      >
        {images.map((img, index) => (
          <div key={`${img}-${index}`} className="relative aspect-square w-full shrink-0 snap-start bg-muted">
            <img
              src={img || "/placeholder.svg"}
              alt={`${title || "Gambar"} ${index + 1}`}
              width={600}
              height={600}
              className="h-full w-full object-cover"
            />
            <div className="absolute bottom-2.5 right-2.5 flex gap-1.5">
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="h-11 w-11 rounded-md border-0 bg-neutral-950/80 text-white hover:bg-neutral-950"
                onClick={(e) => {
                  e.stopPropagation()
                  onShare(img)
                }}
                aria-label={`Bagikan gambar ${index + 1}`}
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="h-11 w-11 rounded-md border-0 bg-neutral-950/80 text-white hover:bg-neutral-950"
                onClick={(e) => {
                  e.stopPropagation()
                  onDownload(img)
                }}
                aria-label={`Unduh gambar ${index + 1}`}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      {images.length > 1 && (
        <>
          <div className="pointer-events-none absolute right-2.5 top-2.5 rounded bg-neutral-950/80 px-2 py-1 font-mono text-xs text-white">
            {currentIndex + 1}/{images.length}
          </div>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="absolute left-2 top-1/2 h-11 w-11 -translate-y-1/2 rounded-md border-0 bg-neutral-950/80 text-white hover:bg-neutral-950"
            onClick={() => scrollToIndex(currentIndex > 0 ? currentIndex - 1 : images.length - 1)}
            aria-label="Gambar sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="absolute right-2 top-1/2 h-11 w-11 -translate-y-1/2 rounded-md border-0 bg-neutral-950/80 text-white hover:bg-neutral-950"
            onClick={() => scrollToIndex(currentIndex < images.length - 1 ? currentIndex + 1 : 0)}
            aria-label="Gambar berikutnya"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          <div className="mt-1 flex flex-wrap justify-center gap-1" role="tablist" aria-label="Pilih gambar">
            {images.map((_, index) => (
              <button
                key={index}
                type="button"
                role="tab"
                aria-selected={index === currentIndex}
                aria-label={`Gambar ${index + 1}`}
                onClick={() => scrollToIndex(index)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md hover:bg-muted/60"
              >
                <span
                  className={`block h-2 rounded-sm transition-all ${
                    index === currentIndex ? "w-6 bg-primary" : "w-2 bg-border"
                  }`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function SingleMediaItem({
  url,
  thumbnail,
  title,
  onDownload,
  onShare,
}: {
  url: string
  thumbnail?: string
  title?: string
  onDownload: (fileUrl: string, mediaType: "image" | "video") => void
  onShare: (fileUrl: string, mediaType: "image" | "video") => void
}) {
  const [mediaType, setMediaType] = useState<"loading" | "image" | "video">("loading")
  const [isImageLoaded, setIsImageLoaded] = useState(false)

  useEffect(() => {
    let active = true
    const img = new Image()
    img.onload = () => {
      if (!active) return
      setMediaType("image")
      setIsImageLoaded(true)
    }
    img.onerror = () => {
      if (!active) return
      setMediaType("video")
    }
    img.src = url
    return () => {
      active = false
    }
  }, [url])

  if (mediaType === "loading") {
    return (
      <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-md border border-border bg-muted text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
        <span className="text-xs">Mendeteksi format media...</span>
      </div>
    )
  }

  if (mediaType === "image") {
    return (
      <div className="relative aspect-square w-full overflow-hidden rounded-md border border-border bg-muted">
        <img
          src={url || "/placeholder.svg"}
          alt={title || "Pratinjau gambar"}
          width={600}
          height={600}
          className={`h-full w-full object-cover transition-opacity duration-200 ${
            isImageLoaded ? "opacity-100" : "opacity-0"
          }`}
          onLoad={() => setIsImageLoaded(true)}
        />
        <div className="absolute bottom-2.5 right-2.5 flex gap-1.5">
          <Button
            type="button"
            size="icon"
            variant="secondary"
            className="h-11 w-11 rounded-md border-0 bg-neutral-950/80 text-white hover:bg-neutral-950"
            onClick={() => onShare(url, "image")}
            aria-label="Bagikan gambar"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="secondary"
            className="h-11 w-11 rounded-md border-0 bg-neutral-950/80 text-white hover:bg-neutral-950"
            onClick={() => onDownload(url, "image")}
            aria-label="Unduh gambar"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-md border border-border bg-muted">
      <video controls className="h-full w-full object-cover" poster={thumbnail} width={640} height={360}>
        <source src={url} type="video/mp4" />
        Browser tidak mendukung pemutaran video.
      </video>
    </div>
  )
}

export default function DownloaderForm() {
  const [url, setUrl] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [loadingTarget, setLoadingTarget] = useState<{ platform: Platform; url: string } | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [isDarkMode, setIsDarkMode] = useState(false)
  const [entries, setEntries] = useState<DownloadEntry[]>([])
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const detectedPlatform = detectPlatform(url)

  // Restore saved theme preference on mount
  useEffect(() => {
    const saved = window.localStorage.getItem("mediagrab-theme")
    if (saved === "dark") {
      setIsDarkMode(true)
      document.documentElement.classList.add("dark")
    } else if (saved === "light") {
      setIsDarkMode(false)
      document.documentElement.classList.remove("dark")
    }
  }, [])

  const toggleTheme = () => {
    setIsDarkMode((prev) => {
      const next = !prev
      if (next) {
        document.documentElement.classList.add("dark")
        window.localStorage.setItem("mediagrab-theme", "dark")
      } else {
        document.documentElement.classList.remove("dark")
        window.localStorage.setItem("mediagrab-theme", "light")
      }
      return next
    })
  }

  const updateEntryStatus = (entryId: string, status?: ItemStatus) => {
    setEntries((prev) => prev.map((entry) => (entry.id === entryId ? { ...entry, status } : entry)))
  }

  const removeEntry = (entryId: string) => {
    setEntries((prev) => prev.filter((entry) => entry.id !== entryId))
  }

  const handlePaste = async () => {
    setFormError(null)
    try {
      if (!navigator.clipboard?.readText) {
        setFormError("Browser membatasi akses clipboard. Tempel tautan secara manual dengan Ctrl+V.")
        inputRef.current?.focus()
        return
      }
      const text = await navigator.clipboard.readText()
      if (!text.trim()) {
        setFormError("Clipboard kosong. Salin tautan TikTok, Instagram, atau Facebook terlebih dahulu.")
        inputRef.current?.focus()
        return
      }
      setUrl(text.trim())
      inputRef.current?.focus()
    } catch {
      setFormError("Izin clipboard ditolak. Tempel tautan secara manual dengan Ctrl+V.")
      inputRef.current?.focus()
    }
  }

  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(key)
      setTimeout(() => {
        setCopiedId((current) => (current === key ? null : current))
      }, 2000)
    } catch {
      window.open(text, "_blank", "noopener,noreferrer")
    }
  }

  const downloadAndShare = async (
    entryId: string,
    fileUrl: string,
    fileName: string,
    fileType: string,
    shouldShare = false,
  ) => {
    updateEntryStatus(entryId, {
      tone: "loading",
      text: shouldShare ? "Menyiapkan file untuk dibagikan..." : "Mengunduh file...",
    })

    try {
      try {
        const response = await fetch(fileUrl, {
          mode: "cors",
          headers: { Accept: "*/*" },
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)

        const blob = await response.blob()
        const file = new File([blob], fileName, { type: fileType })

        if (shouldShare && navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file] })
            updateEntryStatus(entryId, {
              tone: "success",
              text: "File berhasil dibagikan.",
            })
            return true
          } catch {
            // Fall through to local download if share is cancelled or fails
          }
        }

        const blobUrl = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = blobUrl
        a.download = fileName
        a.style.display = "none"
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(blobUrl)

        updateEntryStatus(entryId, {
          tone: "success",
          text: shouldShare
            ? "Berbagi tidak didukung browser ini. File langsung diunduh."
            : "File berhasil diunduh.",
        })
        return true
      } catch {
        try {
          const a = document.createElement("a")
          a.href = fileUrl
          a.download = fileName
          a.target = "_blank"
          a.rel = "noopener noreferrer"
          a.style.display = "none"
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)

          updateEntryStatus(entryId, {
            tone: "success",
            text: "Unduhan dimulai. Periksa folder Downloads di perangkat Anda.",
          })
          return true
        } catch {
          window.open(fileUrl, "_blank", "noopener,noreferrer")
          updateEntryStatus(entryId, {
            tone: "success",
            text: "Media dibuka di tab baru. Klik kanan untuk menyimpan.",
          })
          return true
        }
      }
    } catch (error) {
      updateEntryStatus(entryId, {
        tone: "error",
        text: `Gagal mengunduh (${error instanceof Error ? error.message : "kesalahan tidak diketahui"}). Salin tautan media untuk unduh manual.`,
        fallbackUrl: fileUrl,
      })
      return false
    }
  }

  const downloadAllImages = async (entry: DownloadEntry, images: string[]) => {
    const accountName = extractAccountName(entry.sourceUrl)
    updateEntryStatus(entry.id, {
      tone: "loading",
      text: `Mengunduh ${images.length} gambar...`,
    })

    let successCount = 0
    for (let i = 0; i < images.length; i++) {
      try {
        try {
          const response = await fetch(images[i], { mode: "cors" })
          if (!response.ok) throw new Error("Fetch failed")
          const blob = await response.blob()
          const fileName = `${accountName}_image_${i + 1}_${Date.now() + i}.jpg`
          const blobUrl = URL.createObjectURL(blob)
          const a = document.createElement("a")
          a.href = blobUrl
          a.download = fileName
          a.style.display = "none"
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          URL.revokeObjectURL(blobUrl)
          successCount++
        } catch {
          const a = document.createElement("a")
          a.href = images[i]
          a.download = `${accountName}_image_${i + 1}.jpg`
          a.target = "_blank"
          a.rel = "noopener noreferrer"
          a.style.display = "none"
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          successCount++
        }
        await new Promise((resolve) => setTimeout(resolve, 300))
      } catch {
        // Continue remaining items
      }
    }

    updateEntryStatus(entry.id, {
      tone: successCount > 0 ? "success" : "error",
      text:
        successCount > 0
          ? `Unduhan dimulai untuk ${successCount} dari ${images.length} gambar.`
          : "Gagal mengunduh semua gambar. Coba unduh satu per satu dari slide.",
    })
  }

  const downloadAllMixedMedia = async (
    entry: DownloadEntry,
    items: Array<{ url: string; type?: "image" | "video"; thumbnail?: string }>,
  ) => {
    updateEntryStatus(entry.id, {
      tone: "loading",
      text: `Mengunduh ${items.length} file media...`,
    })

    let successCount = 0
    for (let index = 0; index < items.length; index++) {
      const item = items[index]
      try {
        const mediaType = item.type || (await detectMediaType(item.url))
        const response = await fetch(item.url)
        const blob = await response.blob()
        const fileName = mediaType === "video" ? `video_${index + 1}.mp4` : `image_${index + 1}.jpg`
        const blobUrl = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = blobUrl
        a.download = fileName
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(blobUrl)
        successCount++
        await new Promise((resolve) => setTimeout(resolve, 400))
      } catch {
        // Continue remaining items
      }
    }

    updateEntryStatus(entry.id, {
      tone: successCount > 0 ? "success" : "error",
      text:
        successCount > 0
          ? `Berhasil mengunduh ${successCount} dari ${items.length} file media.`
          : "Gagal mengunduh seluruh media. Coba unduh satu per satu.",
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const trimmedUrl = url.trim()
    if (!trimmedUrl) {
      setFormError("Masukkan tautan TikTok, Instagram, atau Facebook terlebih dahulu.")
      inputRef.current?.focus()
      return
    }

    const platform = detectPlatform(trimmedUrl)
    if (!platform) {
      setFormError("Platform belum didukung. Gunakan tautan dari tiktok.com, instagram.com, atau facebook.com.")
      inputRef.current?.focus()
      return
    }

    setIsLoading(true)
    setLoadingTarget({ platform, url: trimmedUrl })

    try {
      const apiUrl = `/api/media?platform=${encodeURIComponent(platform)}&url=${encodeURIComponent(trimmedUrl)}`

      let result: MediaResult | null = null

      const response = await fetch(apiUrl)
      const data = await response.json().catch(() => null)

      if (!response.ok || !data) {
        throw new Error(data?.error || "Gagal mengambil media. Pastikan tautan bersifat publik lalu coba lagi.")
      }

      if (platform === "TikTok") {
        if (data.data) {
          if (data.data.images && data.data.images.length > 0) {
            result = {
              type: "image-slider",
              url: data.data.images[0],
              thumbnail: data.data.images[0],
              title: data.data.title || "TikTok Slide",
              images: data.data.images,
              music: data.data.music,
            }
          } else if (data.data.play) {
            result = {
              type: "video",
              url: data.data.play,
              thumbnail: data.data.cover || data.data.dynamic_cover || "",
              title: data.data.title || "TikTok Video",
              music: data.data.music,
            }
          }
        } else {
          throw new Error("Media TikTok tidak ditemukan atau bersifat privat.")
        }
      } else {
        if (platform === "Instagram") {
          if (data.url?.data?.length > 0) {
            const seenUrls = new Set<string>()
            const seenThumbnails = new Set<string>()
            const processedMedia: Array<{ url: string; thumbnail: string; type?: "image" | "video" }> = []

            data.url.data.forEach((item: any) => {
              const { url: itemUrl, thumbnail: itemThumbnail, type: itemType } = item
              const dupUrl = Boolean(itemUrl && seenUrls.has(itemUrl))
              const dupThumb = Boolean(itemThumbnail && seenThumbnails.has(itemThumbnail))
              if (!dupUrl && !dupThumb) {
                if (itemUrl) seenUrls.add(itemUrl)
                if (itemThumbnail) seenThumbnails.add(itemThumbnail)

                const normalizedType = itemType === "video" || itemType === "image" ? itemType : undefined

                if (itemUrl) {
                  processedMedia.push({
                    url: itemUrl,
                    thumbnail: itemThumbnail || "",
                    type: normalizedType,
                  })
                } else if (itemThumbnail) {
                  processedMedia.push({
                    url: itemThumbnail,
                    thumbnail: itemThumbnail,
                    type: "image",
                  })
                }
              }
            })

            if (processedMedia.length > 1) {
              result = {
                type: "media-collection",
                url: processedMedia[0].url,
                thumbnail: processedMedia[0].thumbnail,
                title: data.title || "Postingan Instagram",
                mixedMedia: processedMedia,
              }
            } else if (processedMedia.length === 1) {
              result = {
                type: processedMedia[0].type || "unknown",
                url: processedMedia[0].url,
                thumbnail: processedMedia[0].thumbnail,
                title: data.title || "Konten Instagram",
              }
            } else {
              throw new Error("Tidak ada media yang ditemukan pada tautan Instagram ini.")
            }
          } else {
            throw new Error("Gagal mengambil media Instagram. Pastikan akun tidak privat.")
          }
        } else {
          if (data.url?.data?.length > 0) {
            const seenMedia = new Set<string>()
            const videos: Array<{ url: string; resolution?: string }> = []

            data.url.data.forEach((item: any) => {
              if (item.url && !seenMedia.has(item.url)) {
                seenMedia.add(item.url)
                videos.push({
                  url: item.url,
                  resolution: item.resolution,
                })
              }
            })

            if (videos.length > 0) {
              result = {
                type: "video",
                url: videos[0].url,
                thumbnail: "",
                title: "Video Facebook",
                videos,
              }
            } else {
              throw new Error("Video Facebook tidak ditemukan.")
            }
          } else {
            throw new Error("Gagal mengambil video Facebook. Pastikan video bersifat publik.")
          }
        }
      }

      if (!result) {
        throw new Error("Tidak ada media yang bisa diunduh dari tautan ini.")
      }

      const newEntry: DownloadEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        sourceUrl: trimmedUrl,
        platform,
        timestamp: new Date(),
        media: result,
      }

      setEntries((prev) => [newEntry, ...prev])
      setUrl("")
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memproses tautan. Periksa koneksi lalu coba lagi.",
      )
    } finally {
      setIsLoading(false)
      setLoadingTarget(null)
    }
  }

  const renderPreview = (entry: DownloadEntry) => {
    const { media } = entry

    switch (media.type) {
      case "video":
        return (
          <div className="aspect-video w-full overflow-hidden rounded-md border border-border bg-muted">
            <video controls className="h-full w-full object-cover" poster={media.thumbnail} width={640} height={360}>
              <source src={media.url} type="video/mp4" />
              Browser tidak mendukung pemutaran video.
            </video>
          </div>
        )
      case "image":
        return (
          <div className="relative aspect-square w-full overflow-hidden rounded-md border border-border bg-muted">
            <img
              src={media.url || "/placeholder.svg"}
              alt={media.title || "Pratinjau gambar"}
              width={600}
              height={600}
              className="h-full w-full object-cover"
            />
          </div>
        )
      case "image-slider":
        return media.images && media.images.length > 0 ? (
          <ImageCarousel
            images={media.images}
            title={media.title}
            onDownload={(imgUrl) => downloadAndShare(entry.id, imgUrl, "image.jpg", "image/jpeg", false)}
            onShare={(imgUrl) => downloadAndShare(entry.id, imgUrl, "image.jpg", "image/jpeg", true)}
          />
        ) : null
      case "media-collection":
        if (media.mixedMedia && media.mixedMedia.length > 0) {
          return (
            <MediaCarousel
              mediaItems={media.mixedMedia}
              onDownload={(fileUrl, mediaType) =>
                downloadAndShare(
                  entry.id,
                  fileUrl,
                  mediaType === "video" ? "video.mp4" : "image.jpg",
                  mediaType === "video" ? "video/mp4" : "image/jpeg",
                  false,
                )
              }
              onShare={(fileUrl, mediaType) =>
                downloadAndShare(
                  entry.id,
                  fileUrl,
                  mediaType === "video" ? "video.mp4" : "image.jpg",
                  mediaType === "video" ? "video/mp4" : "image/jpeg",
                  true,
                )
              }
            />
          )
        }
        if (media.images && media.images.length > 0) {
          return (
            <ImageCarousel
              images={media.images}
              title={media.title}
              onDownload={(imgUrl) => downloadAndShare(entry.id, imgUrl, "image.jpg", "image/jpeg", false)}
              onShare={(imgUrl) => downloadAndShare(entry.id, imgUrl, "image.jpg", "image/jpeg", true)}
            />
          )
        }
        if (media.videos && media.videos.length > 0) {
          return (
            <div className="aspect-video w-full overflow-hidden rounded-md border border-border bg-muted">
              <video controls className="h-full w-full object-cover" width={640} height={360}>
                <source src={media.videos[0].url} type="video/mp4" />
                Browser tidak mendukung pemutaran video.
              </video>
            </div>
          )
        }
        return null
      case "unknown":
        return (
          <SingleMediaItem
            url={media.url}
            thumbnail={media.thumbnail}
            title={media.title}
            onDownload={(fileUrl, mediaType) =>
              downloadAndShare(
                entry.id,
                fileUrl,
                mediaType === "video" ? "video.mp4" : "image.jpg",
                mediaType === "video" ? "video/mp4" : "image/jpeg",
                false,
              )
            }
            onShare={(fileUrl, mediaType) =>
              downloadAndShare(
                entry.id,
                fileUrl,
                mediaType === "video" ? "video.mp4" : "image.jpg",
                mediaType === "video" ? "video/mp4" : "image/jpeg",
                true,
              )
            }
          />
        )
      default:
        return (
          <div className="aspect-video w-full overflow-hidden rounded-md border border-border bg-muted">
            <img
              src={media.thumbnail || "/placeholder.svg?height=400&width=600"}
              alt={media.title || "Pratinjau media"}
              width={600}
              height={400}
              className="h-full w-full object-cover"
            />
          </div>
        )
    }
  }

  const renderActions = (entry: DownloadEntry) => {
    const { media } = entry
    const hasMultipleImages = Boolean(media.images && media.images.length > 1)
    const hasCustomVideos = Boolean(media.videos && media.videos.length > 0)

    return (
      <div className="flex flex-wrap gap-2">
        {(media.type === "video" || media.type === "unknown") && !hasCustomVideos && (
          <Button
            type="button"
            className="min-h-[44px] rounded-md px-4"
            onClick={() => downloadAndShare(entry.id, media.url, "video.mp4", "video/mp4", false)}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Unduh Video
          </Button>
        )}

        {media.type === "image" && (
          <Button
            type="button"
            className="min-h-[44px] rounded-md px-4"
            onClick={() => downloadAndShare(entry.id, media.url, "image.jpg", "image/jpeg", false)}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Unduh Gambar
          </Button>
        )}

        {hasCustomVideos &&
          media.videos!.map((video, index) => (
            <Button
              key={`${video.url}-${index}`}
              type="button"
              variant={index === 0 ? "default" : "outline"}
              className="min-h-[44px] rounded-md px-4"
              onClick={() => downloadAndShare(entry.id, video.url, "video.mp4", "video/mp4", false)}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {video.resolution ? `Unduh ${video.resolution}` : `Unduh Video ${index + 1}`}
            </Button>
          ))}

        {hasMultipleImages && (
          <Button
            type="button"
            className="min-h-[44px] rounded-md px-4"
            onClick={() => downloadAllImages(entry, media.images!)}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Unduh Semua Gambar ({media.images!.length})
          </Button>
        )}

        {media.mixedMedia && media.mixedMedia.length > 1 && (
          <Button
            type="button"
            className="min-h-[44px] rounded-md px-4"
            onClick={() => downloadAllMixedMedia(entry, media.mixedMedia!)}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Unduh Semua Media ({media.mixedMedia.length})
          </Button>
        )}

        {media.music && (
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] rounded-md px-4"
            onClick={() => downloadAndShare(entry.id, media.music!, "audio.mp3", "audio/mpeg", false)}
          >
            <Music className="h-4 w-4" aria-hidden="true" />
            Unduh Audio
          </Button>
        )}

        {!hasMultipleImages && media.type !== "media-collection" && (
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] rounded-md px-4"
            onClick={async () => {
              let fileName = "image.jpg"
              let fileType = "image/jpeg"
              if (media.type === "video") {
                fileName = "video.mp4"
                fileType = "video/mp4"
              } else if (media.type === "unknown") {
                const detected = await detectMediaType(media.url)
                if (detected === "video") {
                  fileName = "video.mp4"
                  fileType = "video/mp4"
                }
              }
              downloadAndShare(entry.id, media.url, fileName, fileType, true)
            }}
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            Bagikan
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Lewati ke konten utama
      </a>

      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-primary/25 bg-accent text-primary"
                aria-hidden="true"
              >
                <Download className="h-4 w-4" />
              </span>
              <span className="text-base font-bold tracking-tight text-foreground">MediaGrab</span>
            </div>
            <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />
            <span className="hidden truncate font-mono text-xs text-muted-foreground sm:inline">
              TikTok · Instagram · Facebook
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {entries.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                className="min-h-[44px] rounded-md px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
                onClick={() => setEntries([])}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Bersihkan</span>
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-11 w-11 rounded-md"
              onClick={toggleTheme}
              aria-label={isDarkMode ? "Ubah ke mode terang" : "Ubah ke mode gelap"}
              aria-pressed={isDarkMode}
            >
              {isDarkMode ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {/* Workspace Composer */}
        <section aria-labelledby="workspace-heading">
          <h1
            id="workspace-heading"
            className="text-[clamp(1.5rem,3vw,2.125rem)] font-bold leading-tight tracking-tight text-foreground"
          >
            Unduh media dari tautan
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Tempel tautan publik TikTok, Instagram, atau Facebook untuk pratinjau dan unduh langsung tanpa login.
          </p>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-6 rounded-lg border border-border bg-card p-4 sm:p-5"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <label htmlFor="media-url" className="text-sm font-medium text-foreground">
                Tautan media
              </label>
              {detectedPlatform && (
                <span className="rounded bg-accent px-2 py-0.5 font-mono text-xs font-medium text-accent-foreground">
                  {detectedPlatform} terdeteksi
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <input
                  ref={inputRef}
                  id="media-url"
                  name="url"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  placeholder="https://www.tiktok.com/@akun/video/..."
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value)
                    if (formError) setFormError(null)
                  }}
                  disabled={isLoading}
                  aria-invalid={Boolean(formError)}
                  aria-describedby={formError ? "url-error" : "url-hint"}
                  className="min-h-[44px] w-full rounded-md border border-input bg-background px-3.5 pr-11 text-sm text-foreground placeholder:text-muted-foreground disabled:opacity-60"
                />
                {url && !isLoading && (
                  <button
                    type="button"
                    onClick={() => {
                      setUrl("")
                      setFormError(null)
                      inputRef.current?.focus()
                    }}
                    aria-label="Hapus teks tautan"
                    className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePaste}
                  disabled={isLoading}
                  className="min-h-[44px] flex-1 rounded-md px-3.5 sm:flex-none"
                >
                  <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
                  Tempel
                </Button>

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="min-h-[44px] flex-1 rounded-md px-5 font-medium sm:flex-none"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Memproses...
                    </>
                  ) : (
                    "Ambil Media"
                  )}
                </Button>
              </div>
            </div>

            {formError ? (
              <div
                id="url-error"
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            ) : (
              <p id="url-hint" className="mt-2.5 text-xs text-muted-foreground">
                Mendukung tautan publik dari tiktok.com, instagram.com, dan facebook.com.
              </p>
            )}
          </form>
        </section>

        {/* Results Workspace */}
        <section aria-labelledby="results-heading" className="mt-10">
          <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-border pb-2.5">
            <h2 id="results-heading" className="text-sm font-semibold text-foreground">
              Daftar Hasil
            </h2>
            <span className="font-mono text-xs text-muted-foreground">
              {entries.length} {entries.length === 1 ? "item" : "item"}
            </span>
          </div>

          {isLoading && loadingTarget && (
            <div
              role="status"
              aria-live="polite"
              className="mb-5 flex items-start gap-3 rounded-lg border border-border bg-card p-4"
            >
              <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">
                  Mengambil data dari {loadingTarget.platform}...
                </p>
                <p className="mt-1 truncate font-mono text-xs text-muted-foreground">{loadingTarget.url}</p>
              </div>
            </div>
          )}

          {entries.length === 0 && !isLoading ? (
            <div className="rounded-lg border border-dashed border-border bg-card/60 p-6 sm:p-8">
              <p className="text-sm font-medium text-foreground">Belum ada media yang diambil.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Tempel tautan di kolom atas lalu pilih Ambil Media. Pratinjau dan opsi unduhan akan muncul di sini.
              </p>

              <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-border pt-5 sm:grid-cols-3">
                <div>
                  <dt className="font-mono text-xs font-medium text-foreground">TikTok</dt>
                  <dd className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Video, slide gambar, dan file audio MP3 terpisah.
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-xs font-medium text-foreground">Instagram</dt>
                  <dd className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Foto tunggal, reel, dan carousel gambar atau video.
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-xs font-medium text-foreground">Facebook</dt>
                  <dd className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Video publik sesuai resolusi yang tersedia.
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <ol className="space-y-5">
              {entries.map((entry, idx) => {
                const displayNumber = String(entries.length - idx).padStart(2, "0")
                return (
                  <li key={entry.id}>
                    <article className="overflow-hidden rounded-lg border border-border bg-card">
                      {/* Item Metadata Bar */}
                      <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/35 px-4 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5 font-mono text-xs">
                          <span className="text-muted-foreground">{displayNumber}</span>
                          <span className="rounded bg-accent px-2 py-0.5 font-medium text-accent-foreground">
                            {entry.platform}
                          </span>
                          <span className="text-muted-foreground">{formatClock(entry.timestamp)}</span>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-11 w-11 rounded-md text-muted-foreground hover:text-foreground"
                          onClick={() => removeEntry(entry.id)}
                          aria-label={`Hapus hasil ${entry.media.title || entry.platform}`}
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>

                      {/* Item Content */}
                      <div className="grid grid-cols-1 gap-5 p-4 sm:p-5 md:grid-cols-[260px_1fr] lg:grid-cols-[290px_1fr]">
                        <div className="min-w-0">{renderPreview(entry)}</div>

                        <div className="flex min-w-0 flex-col justify-between gap-4">
                          <div className="space-y-3">
                            <div>
                              <h3 className="break-words text-base font-semibold leading-snug text-foreground">
                                {entry.media.title || `Media ${entry.platform}`}
                              </h3>
                              <a
                                href={entry.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex max-w-full items-center gap-1.5 font-mono text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                              >
                                <span className="truncate">{entry.sourceUrl}</span>
                                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              </a>
                            </div>

                            {entry.media.music && (
                              <AudioPlayer
                                audioUrl={entry.media.music}
                                title={entry.media.title}
                                onDownload={() =>
                                  downloadAndShare(entry.id, entry.media.music!, "audio.mp3", "audio/mpeg", false)
                                }
                              />
                            )}
                          </div>

                          <div className="space-y-3">
                            {renderActions(entry)}

                            {entry.status && (
                              <div
                                role={entry.status.tone === "error" ? "alert" : "status"}
                                aria-live="polite"
                                className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs ${
                                  entry.status.tone === "error"
                                    ? "border-destructive/30 bg-destructive/10 text-destructive"
                                    : entry.status.tone === "success"
                                      ? "border-primary/30 bg-accent text-accent-foreground"
                                      : "border-border bg-muted/50 text-foreground"
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  {entry.status.tone === "loading" && (
                                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                                  )}
                                  {entry.status.tone === "success" && (
                                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  )}
                                  {entry.status.tone === "error" && (
                                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  )}
                                  <span>{entry.status.text}</span>
                                </span>

                                {entry.status.fallbackUrl && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="min-h-[44px] rounded-md px-3 text-xs"
                                    onClick={() => copyToClipboard(entry.status!.fallbackUrl!, entry.id)}
                                  >
                                    {copiedId === entry.id ? (
                                      <>
                                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                        Tersalin
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                        Salin Tautan
                                      </>
                                    )}
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      </main>

      <footer className="border-t border-border bg-card/60">
        <div className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
          <p className="text-xs text-muted-foreground">
            MediaGrab · Gunakan hanya untuk kebutuhan pribadi dan hormati hak cipta pembuat konten.
          </p>
        </div>
      </footer>
    </div>
  )
}

import { ArrowLeft, Download } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export default async function ResultPage({
  searchParams,
}: {
  searchParams: Promise<{ url?: string }>
}) {
  const params = await searchParams
  const originalUrl = params.url

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-md border border-primary/25 bg-accent text-primary"
              aria-hidden="true"
            >
              <Download className="h-4 w-4" />
            </span>
            <span className="text-base font-bold tracking-tight text-foreground">MediaGrab</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Hasil Unduhan</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {originalUrl
            ? "Proses unduhan sekarang dilakukan langsung dari halaman utama."
            : "Belum ada tautan yang dikirim. Kembali ke halaman utama untuk menempel tautan."}
        </p>

        {originalUrl && (
          <div className="mt-5 rounded-lg border border-border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Tautan asal</p>
            <p className="mt-1 break-all font-mono text-xs text-foreground">{originalUrl}</p>
          </div>
        )}

        <div className="mt-6">
          <Button asChild className="min-h-[44px] rounded-md px-4">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Kembali ke MediaGrab
            </Link>
          </Button>
        </div>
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

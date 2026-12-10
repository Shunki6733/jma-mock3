import { Button } from '@cloudflare/kumo'
import { Link, useRouter, type ErrorPageProps } from '@void/react'

export default function ErrorPage({ error }: ErrorPageProps) {
  const router = useRouter()
  return (
    <section className="space-y-3 py-6">
      <p className="text-xs text-kumo-subtle">HTTP {error.status}</p>
      <h1 className="text-2xl font-semibold">照合を読み込めませんでした</h1>
      <p className="text-sm text-kumo-subtle">{error.message}</p>
      <div className="flex items-center gap-4 pt-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() => void router.refresh()}
        >
          再読み込み
        </Button>
        <Link href="/" className="text-sm text-kumo-brand">
          照合ボードへ戻る
        </Link>
      </div>
    </section>
  )
}

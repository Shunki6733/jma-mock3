import { Link, type ErrorPageProps } from '@void/react'

export default function NotFoundPage({ error }: ErrorPageProps) {
  return (
    <section className="space-y-3 py-6">
      <p className="text-xs text-kumo-subtle">HTTP {error.status}</p>
      <h1 className="text-2xl font-semibold">ページが見つかりません</h1>
      <p className="text-sm text-kumo-subtle">
        指定されたURLのページは存在しません。
      </p>
      <p>
        <Link href="/" className="text-sm text-kumo-brand">
          照合ボードへ戻る
        </Link>
      </p>
    </section>
  )
}

import {
  ArrowCounterClockwise,
  Calculator,
  CalendarBlank,
  FileText,
  Scales,
} from '@phosphor-icons/react'
import { action, Link, useRouter } from '@void/react'
import { useState, type ReactNode } from 'react'

const NAV = [
  { href: '/', label: '照合ボード', icon: Scales, prefix: false },
  { href: '/quotes', label: '見積', icon: FileText, prefix: true },
  { href: '/plans', label: '審査計画', icon: CalendarBlank, prefix: true },
  {
    href: '/simulator',
    label: '規程シミュレーター',
    icon: Calculator,
    prefix: true,
  },
] as const

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [resetting, setResetting] = useState(false)

  const handleReset = async () => {
    setResetting(true)
    try {
      await action('/?reset', {
        data: { returnTo: router.path },
        preserveScroll: true,
      })
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="min-h-screen bg-kumo-canvas lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="border-b border-kumo-line bg-kumo-contrast text-kumo-base lg:min-h-screen lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 px-4 py-4 lg:block">
          <div>
            <p className="text-[11px] tracking-[0.16em] text-kumo-base/70">
              JMA SETTLEMENT
            </p>
            <p className="mt-1 text-lg font-semibold">支払・請求照合</p>
            <p className="mt-1 text-xs leading-5 text-kumo-base/70">
              AA405 版30 / AA402 版30
            </p>
          </div>
          <button
            type="button"
            disabled={resetting}
            onClick={() => void handleReset()}
            className="inline-flex items-center gap-1.5 rounded-md bg-kumo-base/10 px-2.5 py-1.5 text-xs font-medium text-kumo-base/90 ring-1 ring-kumo-base/20 transition-colors hover:bg-kumo-base/20 disabled:opacity-50 lg:mt-4"
          >
            <ArrowCounterClockwise size={14} />
            {resetting ? 'リセット中...' : '初期状態に戻す'}
          </button>
        </div>
        <nav className="flex flex-wrap gap-1.5 px-3 pb-3 lg:block lg:space-y-1 lg:px-3">
          {NAV.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                {...(item.prefix ? { activeMatch: 'prefix' as const } : {})}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-kumo-base/75 hover:bg-kumo-base/10 data-[void-active]:bg-kumo-base/15 data-[void-active]:text-kumo-base data-[void-active]:hover:bg-kumo-base/15 data-[void-pending]:opacity-60"
              >
                <Icon size={16} />
                {item.label}
              </Link>
            )
          })}
        </nav>
      </aside>
      <main className="min-w-0 px-4 py-5 sm:px-6">{children}</main>
    </div>
  )
}

import { type LinkComponentProps, LinkProvider } from '@cloudflare/kumo/utils'
import { useRouter } from '@void/react'
import { forwardRef, type ReactNode } from 'react'
import type { Href } from 'void/routes'

import { Shell } from '@/components/Shell'
import '@/styles.css'

function isClientRouteHref(value: unknown): value is Href {
  return (
    typeof value === 'string' &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.startsWith('/api/')
  )
}

const AppLink = forwardRef<HTMLAnchorElement, LinkComponentProps>(
  function AppLink({ href, to: _to, onClick, ...rest }, ref) {
    const router = useRouter()

    return (
      <a
        ref={ref}
        href={href}
        {...rest}
        onClick={(event) => {
          onClick?.(event)
          if (!isClientRouteHref(href) || event.defaultPrevented) {
            return
          }
          if (
            event.button !== 0 ||
            event.metaKey ||
            event.altKey ||
            event.ctrlKey ||
            event.shiftKey
          ) {
            return
          }
          event.preventDefault()
          void router.visit(href)
        }}
      />
    )
  },
)

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <LinkProvider component={AppLink}>
      <Shell>{children}</Shell>
    </LinkProvider>
  )
}

import { defineConfig } from 'void/config'

export default defineConfig({
  routing: {
    typedRoutes: true,
  },
  head: {
    title: '支払・請求照合',
    titleTemplate: '%s | 支払・請求照合',
    htmlAttrs: { lang: 'ja' },
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
    ],
    link: [
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      {
        rel: 'preconnect',
        href: 'https://fonts.gstatic.com',
        crossorigin: '',
      },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+JP:wght@400;500;600;700&display=swap',
      },
    ],
  },
  worker: {
    compatibility_date: '2026-10-06',
    compatibility_flags: ['nodejs_compat'],
  },
  cloudflare: {
    name: 'jma-settlement',
  },
})

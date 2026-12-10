import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import { voidReact } from '@void/react/plugin'
import { defineConfig } from 'vite-plus'
import { voidPlugin } from 'void'

const rootDir = fileURLToPath(new URL('.', import.meta.url))
const isVitest = Boolean(process.env.VITEST)

export default defineConfig({
  server: {
    port: 5175,
    strictPort: false,
    host: 'localhost',
  },
  resolve: {
    alias: {
      '@': resolve(rootDir, 'src'),
      '@schema': resolve(rootDir, 'db/schema.ts'),
    },
  },
  plugins: [...(isVitest ? [] : [voidPlugin()]), voidReact(), tailwindcss()],
  lint: {
    categories: {
      correctness: 'error',
      suspicious: 'error',
      pedantic: 'off',
      nursery: 'off',
    },
    ignorePatterns: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.vitest/**',
      '**/.void/**',
      '**/.cloudflare/**',
      '**/.wrangler/**',
    ],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'typescript/no-explicit-any': 'error',
    },
    overrides: [
      {
        files: [
          'src/**/*.{ts,tsx}',
          'pages/**/*.{ts,tsx}',
          'routes/**/*.{ts,tsx}',
          'db/**/*.ts',
          'env.ts',
          'void.config.ts',
        ],
        plugins: ['eslint', 'typescript', 'unicorn', 'oxc', 'react', 'import'],
        rules: {
          'react/react-in-jsx-scope': 'off',
          'react-hooks/rules-of-hooks': 'error',
          'react-hooks/exhaustive-deps': 'error',
        },
      },
      {
        files: ['vite.config.ts'],
        env: { node: true },
        rules: {
          'no-console': 'off',
        },
      },
      {
        files: ['src/**/*.{test,spec}.{ts,tsx}'],
        plugins: ['vitest'],
        rules: {
          'typescript/no-explicit-any': 'off',
        },
      },
    ],
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
  fmt: {
    semi: false,
    singleQuote: true,
    trailingComma: 'all',
    printWidth: 80,
  },
})

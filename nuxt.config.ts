import { resolve } from 'path'
import { DEFAULT_LOCALE, LOCALES } from './shared/i18n'

// Avoid concurrent mkdir failures in Rollup output on Windows.
const fileOperationOptions = process.platform === 'win32' ? { maxParallelFileOps: 1 } : {}

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  app: {
    head: {
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'icon', type: 'image/png', sizes: '96x96', href: '/favicon-96x96.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/site.webmanifest' },
      ],
    },
  },
  // Private, stable base for WIKI_DATA_ROOT (also when the compiled server's cwd changes).
  runtimeConfig: {
    wikiDataProjectRoot: resolve(__dirname),
  },
  modules: [
    '@nuxtjs/i18n',
    '@element-plus/nuxt',
    'nuxt-svgo',
    '@nuxtjs/leaflet'
  ],
  i18n: {
    defaultLocale: DEFAULT_LOCALE,
    locales: [...LOCALES],
    strategy: 'prefix_except_default',
    detectBrowserLanguage: false,
  },
  components: [
    {
      path: '~/components',
      pathPrefix: false,
    },
  ],
  vite: {
    build: { rollupOptions: fileOperationOptions },
  },
  nitro: {
    rollupConfig: fileOperationOptions,
    publicAssets: [
      { dir: 'public' },
    ]
  },
  css: [
    '~/assets/styles/global.css',
    'leaflet/dist/leaflet.css'
  ]
})

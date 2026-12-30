import sitemap from '@astrojs/sitemap'
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://openchef.autrey.dev',
  integrations: [sitemap()],
  redirects: { '/docs': '/docs/self-hosting/' },
  markdown: { syntaxHighlight: false },
  vite: { server: { fs: { allow: ['..'] } } },
})

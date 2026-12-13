import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** A real AdSense publisher id: "ca-pub-" + 16 digits. Placeholders like ca-pub-XXXX… are ignored. */
const ADSENSE_ID_RE = /^ca-pub-\d{16}$/

/**
 * Fills the `<!-- adsense:head -->` slot in index.html with the AdSense site-verification meta tag and
 * loader script, but ONLY when VITE_ADSENSE_CLIENT_ID holds a real id. With no id (or a placeholder)
 * nothing is injected, so no broken requests go to Google before approval.
 */
function adsenseHead(clientId: string): Plugin {
  return {
    name: 'ipulse-adsense-head',
    transformIndexHtml(html) {
      const id = clientId.trim()
      const tags = ADSENSE_ID_RE.test(id)
        ? [
            `<meta name="google-adsense-account" content="${id}" />`,
            `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${id}" crossorigin="anonymous"></script>`,
          ].join('\n    ')
        : '<!-- AdSense inactive: set VITE_ADSENSE_CLIENT_ID=ca-pub-################ and rebuild -->'
      return html.replace('<!-- adsense:head -->', tags)
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react(), adsenseHead(env.VITE_ADSENSE_CLIENT_ID ?? '')],
    build: {
      rollupOptions: {
        output: {
          // Split heavy vendors out of the public entry chunk (the /admin CMS is lazy-loaded separately).
          manualChunks(id: string) {
            if (!id.includes('node_modules')) return undefined
            if (id.includes('@supabase')) return 'vendor-supabase'
            if (id.includes('lucide-react')) return 'vendor-icons'
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'vendor-react'
            return undefined
          },
        },
      },
    },
  }
})

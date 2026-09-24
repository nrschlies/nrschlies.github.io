import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages can't set response headers, so the policy ships as a <meta> tag.
// Build only: the dev server relies on inline scripts for hot reload.
// 'unsafe-inline' styles are needed by MathJax's CHTML output.
const MATHJAX = 'https://cdn.jsdelivr.net/npm/mathjax@3.2.2/'
const CSP = [
  "default-src 'self'",
  `script-src 'self' ${MATHJAX}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  `font-src 'self' https://fonts.gstatic.com ${MATHJAX}`,
  "img-src 'self' data:",
  `connect-src 'self' https://api.github.com ${MATHJAX}`,
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  'upgrade-insecure-requests',
].join('; ')

const cspMeta = {
  name: 'csp-meta',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace(
      '<meta charset="UTF-8" />',
      `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}">\n    <meta name="referrer" content="strict-origin-when-cross-origin">`,
    ),
}

export default defineConfig({
  base: '/',
  plugins: [react(), cspMeta],
  server: {
    port: parseInt(globalThis.process.env.PORT) || 5173,
    strictPort: false,
  },
})

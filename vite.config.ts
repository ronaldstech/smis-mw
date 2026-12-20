import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const apiUrl = new URL(
    env.VITE_API_URL ?? 'https://last-minute-mw.online/smis-mw-api/index.php',
  )
  const proxyPrefix = apiUrl.pathname.replace(/\/index\.php$/, '') || '/smis-mw-api'

  return {
    devtools: {
      // Remove this `apply` property to enable devtools for build as well
      apply: 'serve',
    },
    plugins: [react()],
    server: {
      proxy: {
        [proxyPrefix]: {
          target: apiUrl.origin,
          changeOrigin: true,
        },
      },
    },
  }
})

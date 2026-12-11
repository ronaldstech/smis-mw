import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const apiTarget = new URL(
    env.VITE_API_URL ?? 'http://192.168.1.168/smis-backend/index.php',
  ).origin

  return {
    devtools: {
      // Remove this `apply` property to enable devtools for build as well
      apply: 'serve',
    },
    plugins: [react()],
    server: {
      proxy: {
        '/smis-backend': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
  }
})

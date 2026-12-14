import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const { SOMTODO_BACKEND_URL } = loadEnv(mode, process.cwd(), 'SOMTODO_')

  return {
    plugins: [react()],
    base: './',
    server: {
      proxy: {
        '/somtodo/rest': {
          target: SOMTODO_BACKEND_URL || 'http://localhost:8080',
          changeOrigin: true,
          cookieDomainRewrite: '',
        },
      },
    },
  }
})

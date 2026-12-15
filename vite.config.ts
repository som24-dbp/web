import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// 개발 중 /somtodo/api, /somtodo/rest 요청을 백엔드로 전달
// 배포된 백엔드로 테스트하려면 .env.local에 SOMTODO_BACKEND_URL 설정
export default defineConfig(({ mode }) => {
  const { SOMTODO_BACKEND_URL } = loadEnv(mode, process.cwd(), 'SOMTODO_')
  const backend = SOMTODO_BACKEND_URL || 'http://localhost:8080'

  return {
    plugins: [react()],
    base: './',
    server: {
      proxy: {
        '/somtodo/api': {
          target: backend,
          changeOrigin: true,
          cookieDomainRewrite: '',
        },
        '/somtodo/rest': {
          target: backend,
          changeOrigin: true,
          cookieDomainRewrite: '',
        },
      },
    },
  }
})
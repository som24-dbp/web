import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// 개발 중 /somtodo/api, /somtodo/rest 요청을 백엔드(Tomcat)로 넘긴다.
// 같은 출처로 요청하므로 CORS 없이 세션 쿠키를 쓸 수 있다.
// 배포된 백엔드로 테스트하려면 .env.local에 SOMTODO_BACKEND_URL을 설정한다.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backend = env.SOMTODO_BACKEND_URL || 'http://localhost:8080'

  return {
    plugins: [react()],
    base: './',
    server: {
      proxy: {
        '/somtodo/api': { target: backend, changeOrigin: true },
        '/somtodo/rest': { target: backend, changeOrigin: true },
      },
    },
  }
})

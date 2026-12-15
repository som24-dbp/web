import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

test('LOGIN and JOIN have separate screens and Google links without a client ID', async t => {
  const vite = await createServer({
    configFile: false, envDir: false,
    define: { 'import.meta.env.VITE_GOOGLE_CLIENT_ID': '""' },
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  async function render(page) {
    const { default: Page } = await vite.ssrLoadModule('/src/pages/' + page + '.tsx')
    return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Page)))
  }
  const start = await render('Start')
  assert.match(start, /start-login"[^>]*href="\/login"/)
  assert.match(start, /start-join"[^>]*href="\/join"/)
  const login = await render('Login')
  const signup = await render('SignUp')
  for (const html of [login, signup]) assert.ok(html.includes('href="/somtodo/rest/user/google/start"'))
  assert.doesNotMatch(login, /테스트 계정용/)
  assert.match(login, /Google로 로그인/)
  assert.match(login, /type="password"/)
  assert.match(signup, /Google로 가입하기/)
  assert.doesNotMatch(signup, /type="password"/)
})

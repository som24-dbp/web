import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({
  configFile: false, server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
after(() => vite.close())
const [auth, plan, team, todo, client, dates] = await Promise.all(
  ['api/auth', 'api/plan', 'api/team', 'api/todo', 'api/client', 'personalTodos']
    .map(path => vite.ssrLoadModule('/src/' + path + '.ts')),
)

test('KST business day changes at 04:00 and overdue points differ from today', () => {
  assert.equal(dates.businessDateKey(new Date('2026-11-29T03:59:59+09:00')), '2026-11-28')
  assert.equal(dates.businessDateKey(new Date('2026-11-29T04:00:00+09:00')), '2026-11-29')
  assert.equal(dates.priorityScore(3, '2026-11-28', '2026-11-29'), 65)
  assert.equal(dates.priorityScore(3, '2026-11-29', '2026-11-29'), 60)
})

test('session cookie, API paths, string IDs and request bodies', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push([url, options])
    return options.method === 'DELETE' && url.endsWith('/tasks/310')
      ? new Response(null, { status: 204 }) : Response.json({ ok: true })
  })
  const cases = [
    [auth.getGoogleNonce, 'GET', 'rest/user/google'],
    [() => auth.loginWithGoogle('token'), 'POST', 'rest/user/google', { credential: 'token' }],
    [() => plan.confirmPlan(['204','310']), 'POST', 'api/plans/today/confirm', { todoIds: ['204','310'] }],
    [() => plan.addPlanItem('311'), 'POST', 'api/plans/today/items', { todoId: '311' }],
    [plan.markRestDay, 'POST', 'api/plans/today/rest'],
    [plan.cancelRestDay, 'DELETE', 'api/plans/today/rest'],
    [plan.finishDay, 'POST', 'api/day/finish'],
    [() => plan.getReport('2026-11-29'), 'GET', 'api/reports/2026-11-29'],
    [() => plan.carryItems('2026-11-29',['501']), 'POST', 'api/reports/2026-11-29/carry', { itemIds: ['501'] }],
    [() => todo.changeTodoStatus('204','COMPLETED'), 'PATCH', 'api/todos/204/status', { status: 'COMPLETED' }],
    [() => team.joinTeam('K7Q2PM'), 'POST', 'api/teams/join', { inviteCode: 'K7Q2PM' }],
    [() => team.changeTeamTaskStatus('1','310','IN_PROGRESS'), 'PATCH', 'api/teams/1/tasks/310/status', { status: 'IN_PROGRESS' }],
    [() => team.requestPass('310','102','부탁해요'), 'POST', 'api/passes', { todoId: '310', toUserId: '102', message: '부탁해요' }],
    [() => team.acceptPass('703'), 'POST', 'api/passes/703/accept'],
    [() => team.rejectPass('703'), 'POST', 'api/passes/703/reject'],
    [() => team.deleteTeamTask('1','310'), 'DELETE', 'api/teams/1/tasks/310', undefined, null],
  ]
  for (const [call, method, path, body, expected = { ok: true }] of cases) {
    assert.deepEqual(await call(), expected)
    const [url, options] = calls.shift()
    assert.equal(url, '/somtodo/' + path)
    assert.equal(options.credentials, 'include')
    assert.equal(options.method ?? 'GET', method)
    assert.equal(options.body, JSON.stringify(body))
    if (body) assert.equal(options.headers.get('Content-Type'), 'application/json')
  }
})

test('session expiry, pass conflict and invalid proxy response', async t => {
  const responses = [
    Response.json({ code: 'PASS_INVALID', message: '종료' }, { status: 409 }),
    Response.json({ code: 'UNAUTHENTICATED' }, { status: 401 }),
    new Response('<html>'),
  ]
  t.mock.method(globalThis, 'fetch', async () => responses.shift())
  const expired = t.mock.fn()
  client.onUnauthenticated(expired)
  t.after(() => client.onUnauthenticated(null))
  await assert.rejects(team.acceptPass('1'), { code: 'PASS_INVALID', message: '종료' })
  assert.equal(expired.mock.callCount(), 0)
  await assert.rejects(auth.getMe(), { code: 'UNAUTHENTICATED' })
  assert.equal(expired.mock.callCount(), 1)
  await assert.rejects(plan.getTodayPlan(), { code: 'INVALID_RESPONSE' })
})

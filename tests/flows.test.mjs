import { test } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'
import { createElement, act } from 'react'

const date = '2026-12-15'
const member = { id: '2', nickname: '팀원', setupDone: true }
const leader = { id: '1', nickname: '팀장', setupDone: true }
const task = { id: '310', title: '발표', owner: leader, status: 'PLANNED', importance: 3, priorityScore: 30 }
const team = { id: '10', name: '데베프', inviteCode: 'ABC123', leader, myRole: 'LEADER',
  members: [leader, member].map(user => ({ userId: user.id, nickname: user.nickname })), tasks: [] }
const emptyPlan = { date, items: [], candidates: [], settled: false, rest: false, confirmed: false }

async function setup(t) {
  const vite = await createServer({
    configFile: false, envDir: false, server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/#/login' })
  const { window } = dom
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage,
    FormData: window.FormData, IS_REACT_ACT_ENVIRONMENT: true })
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  window.HTMLDialogElement.prototype.close = function () { this.open = false }
  const { createRoot } = await import('react-dom/client')
  const { default: App } = await vite.ssrLoadModule('/src/App.tsx')
  const root = createRoot(document.querySelector('#root'))
  const state = { user: leader, plan: emptyPlan, reports: [], teams: [], passes: [] }
  const routes = {
    'GET users/me': () => ({ user: state.user }),
    'POST auth/login': () => ({ user: state.user }),
    'GET home': () => ({ character: state.user, today: state.plan, pendingPassCount: 0 }),
    'GET plans/today': () => state.plan,
    'GET reports': () => state.reports,
    'GET categories': () => [],
    'GET todos': () => [],
    'GET teams': () => state.teams,
    'GET teams/10': () => state.teams[0],
    'GET passes?box=received': () => state.passes,
    'GET passes?box=sent': () => [],
  }
  const errors = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const key = (options.method ?? 'GET') + ' ' + url.replace('/somtodo/api/', '')
    try {
      assert.ok(routes[key], key)
      return Response.json(routes[key](options.body && JSON.parse(options.body)))
    } catch (error) {
      errors.push(error)
      return Response.json({}, { status: 500 })
    }
  })
  t.after(async () => {
    await act(() => root.unmount())
    window.close()
    await vite.close()
    if (errors.length) throw errors[0]
  })
  const find = selector => {
    const node = document.querySelector(selector)
    assert.ok(node, selector + ' ' + document.body.textContent)
    return node
  }
  async function step(action) {
    await act(async () => { action(); await new Promise(resolve => setTimeout(resolve, 5)) })
    if (errors.length) throw errors[0]
  }
  const go = path => step(() => { window.location.hash = path })
  const submit = (selector, fields) => step(() => {
    const form = find(selector)
    for (const [name, value] of Object.entries(fields)) form.elements.namedItem(name).value = value
    form.requestSubmit()
  })
  const click = selector => step(() => find(selector).click())
  await step(() => root.render(createElement(App)))
  return { state, routes, find, step, go, submit, click }
}

test('first setup, new todo, confirm, complete, finish and reopen report', async t => {
  const { state, routes, find, step, go, submit, click } = await setup(t)
  state.user = { ...leader, setupDone: false }
  routes['PUT users/me/setup'] = input => {
    assert.equal(input.nickname, leader.nickname)
    state.user = leader
    return { user: leader }
  }
  routes['POST todos'] = input => {
    assert.equal(input.title, task.title)
    state.plan = { ...emptyPlan, candidates: [task] }
    return task
  }
  const item = { id: '501', todoId: task.id, title: task.title, todoStatus: task.status }
  routes['POST plans/today/confirm'] = input => {
    assert.deepEqual(input.todoIds, [task.id])
    return state.plan = { ...emptyPlan, confirmed: true, items: [item] }
  }
  routes['PATCH todos/310/status'] = input => {
    assert.equal(input.status, 'COMPLETED')
    item.todoStatus = input.status
    return { ...task, status: input.status }
  }
  let finishes = 0
  routes['POST day/finish'] = () => {
    finishes++
    state.plan.settled = true
    return { date, confirmed: true, levelChange: 'SAME', items: [{ ...item, result: 'DONE' }], doneCount: 1, targetCount: 1 }
  }
  routes['GET reports/' + date] = () => ({ date, items: [{ ...item, result: 'DONE' }] })
  await submit('.login-form', { email: 'demo@example.org', password: 'demo' })
  await submit('.join-board', { nickname: leader.nickname })
  await click('.today-empty a')
  await submit('.todo-form', { title: task.title })
  await go('/home')
  await click('.today-tasks input')
  await click('.today-plan-footer button')
  await step(() => {
    const select = find('.confirmed-tasks select')
    select.value = 'COMPLETED'
    select.dispatchEvent(new window.Event('change', { bubbles: true }))
  })
  await step(() => {
    const button = find('.confirmed-footer button')
    button.click()
    button.click()
  })
  assert.match(find('.report-tasks').textContent, /발표완료/)
  await click('.report-back')
  await click('.today-empty button')
  assert.equal(finishes, 1)
  assert.match(find('.report-tasks').textContent, /발표완료/)
})

test('leader creates team, member joins, leader assigns task and member accepts pass', async t => {
  const { state, routes, go, submit, click, find } = await setup(t)
  routes['POST teams'] = body => {
    assert.equal(body.teamName, team.name)
    state.teams = [{ ...team, members: team.members.slice(0, 1) }]
    return state.teams[0]
  }
  routes['POST teams/join'] = body => {
    assert.equal(body.inviteCode, team.inviteCode)
    state.teams[0].members = team.members
    return state.teams[0]
  }
  routes['POST teams/10/tasks'] = body => {
    assert.equal(body.assigneeId, leader.id)
    state.teams[0].tasks = [task]
    return task
  }
  routes['POST passes'] = body => {
    assert.equal(body.toUserId, member.id)
    assert.equal(body.todoId, task.id)
    state.passes = [{ id: '703', todo: task, team, from: leader, to: member, status: 'PENDING', direction: 'RECEIVED' }]
    return state.passes[0]
  }
  routes['GET passes/703'] = () => state.passes[0]
  routes['POST passes/703/accept'] = () => ({ ...state.passes[0], status: 'ACCEPTED' })
  async function login(user) {
    await go('/login')
    state.user = user
    if (state.teams.length) state.teams[0].myRole = user === leader ? 'LEADER' : 'MEMBER'
    await submit('.login-form', { email: user.id + '@example.org', password: 'demo' })
  }
  await login(leader)
  await go('/team/add')
  await submit('.team-create', { teamName: team.name })
  assert.equal(find('.team-invite strong').textContent, team.inviteCode)
  await login(member)
  await go('/team/add')
  await submit('form:has([name=inviteCode])', { inviteCode: team.inviteCode })
  assert.match(find('.team-work-header').textContent, /팀원 2명/)
  await login(leader)
  await go('/team/10/tasks/new')
  await submit('.todo-form', { title: task.title })
  await click('a[href$="/pass"]')
  await submit('.help-wanted-send', { recipient: member.id })
  await login(member)
  await go('/team/passes')
  await click('.pass-open')
  await click('.help-wanted-accept')
  assert.match(find('.pass-result-message').textContent, /수락/)
})

test('weekly rest blocks Sunday after Monday and allows the following Monday', async t => {
  const { state, routes, go, click, find } = await setup(t)
  state.reports = [{ date: '2026-12-14', rest: true, settleType: 'MANUAL' }]
  state.plan = { ...emptyPlan, date: '2026-12-20' }
  await go('/home')
  await click('.today-plan-rest')
  assert.match(find('dialog').textContent, /이미 썼어요/)
  await click('dialog button')
  await go('/')
  state.plan = { ...emptyPlan, date: '2026-12-21' }
  routes['POST plans/today/rest'] = () => ({ ...state.plan, rest: true })
  await go('/home')
  await click('.today-plan-rest')
  await click('dialog button:last-child')
  assert.match(find('.today-plan').textContent, /오늘은 휴식일입니다/)
})

import type { CharacterId } from './characters'
import type { TaskStatus } from './dailyResults'

export type TeamTask = {
  id: number
  title: string
  dueDate: string
  importance: number
  assignee: string
  status: TaskStatus
  completedAt?: string
}

export type PassStatus = 'pending' | 'accepted' | 'rejected' | 'closed'

export type TeamPassRequest = {
  id: string
  taskId: number
  title: string
  dueDate: string
  importance?: number
  from: string
  to: string
  message: string
  status: PassStatus
  respondedAt?: string
  senderCharacter?: CharacterId
}

export type LocalTeam = {
  code: string
  name: string
  leader: string
  members: string[]
  tasks?: TeamTask[]
  passes?: TeamPassRequest[]
}

const storageKey = 'somtodo.teams'
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function readTeams(): LocalTeam[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}

function writeTeams(teams: LocalTeam[]) {
  window.localStorage.setItem(storageKey, JSON.stringify(teams))
}

export function initializeMockTeam(leader: string, previousMemberId: string, member: string) {
  const teams = readTeams()
  const code = 'MOCKDB'
  const existing = teams.find((team) => team.code === code)
  if (existing) {
    if (existing.members.includes(previousMemberId)) renameTeamMember(previousMemberId, leader)
    joinTeam(code, member)
    return
  }

  writeTeams([...teams, {
    code,
    name: '데베프',
    leader,
    members: [leader, member],
    tasks: [{
      id: Math.max(Date.now(), ...teams.flatMap((team) => team.tasks ?? []).map((task) => task.id + 1)),
      title: '발표하기',
      dueDate: '',
      importance: 3,
      assignee: leader,
      status: 'todo',
    }],
  }])
}

export function createTeam(name: string, leader: string) {
  const teams = readTeams()
  let code: string
  do {
    const bytes = crypto.getRandomValues(new Uint8Array(6))
    code = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')
  } while (teams.some((team) => team.code === code))

  const team = { code, name, leader, members: [leader] }
  writeTeams([...teams, team])
  return team
}

export function joinTeam(code: string, nickname: string) {
  const teams = readTeams()
  const team = teams.find((entry) => entry.code === code.trim().toUpperCase())
  if (!team) return null
  if (team.members.includes(nickname)) return team

  const joined = { ...team, members: [...team.members, nickname] }
  writeTeams(teams.map((entry) => entry.code === team.code ? joined : entry))
  return joined
}

function updateTeam(code: string, update: (team: LocalTeam) => LocalTeam) {
  const teams = readTeams()
  const team = teams.find((entry) => entry.code === code)
  if (!team) throw new Error('팀을 찾을 수 없습니다.')
  const updated = update(team)
  writeTeams(teams.map((entry) => entry.code === code ? updated : entry))
}

export function isTeamPassActive(team: LocalTeam, pass: TeamPassRequest) {
  const task = team.tasks?.find(({ id }) => id === pass.taskId)
  return !!task && task.status !== 'done' && task.assignee === pass.from
    && team.members.includes(pass.from) && team.members.includes(pass.to)
}

function closeInactivePasses(team: LocalTeam): TeamPassRequest[] {
  return (team.passes ?? []).map((pass) => pass.status === 'pending' && !isTeamPassActive(team, pass)
    ? { ...pass, status: 'closed' }
    : pass)
}

function updateTeamTasks(code: string, update: (team: LocalTeam) => TeamTask[]) {
  updateTeam(code, (team) => {
    const tasks = update(team)
    return { ...team, tasks, passes: closeInactivePasses({ ...team, tasks }) }
  })
}

export function saveTeamTask(code: string, actor: string, fields: Omit<TeamTask, 'id'>, id?: number) {
  updateTeamTasks(code, (team) => {
    if (team.leader !== actor) throw new Error('팀장만 작업을 편집할 수 있습니다.')
    if (!team.members.includes(fields.assignee)) throw new Error('팀원 중 담당자를 선택해 주세요.')
    const items = team.tasks ?? []
    const existing = items.find((task) => task.id === id)
    if (id !== undefined && !existing) throw new Error('작업을 찾을 수 없습니다.')
    const status = existing && existing.assignee !== actor ? existing.status : fields.status
    const completedAt = status === 'done' ? (existing?.completedAt ?? new Date().toISOString()) : undefined
    const nextId = id ?? Math.max(Date.now(), ...readTeams().flatMap((entry) => entry.tasks ?? []).map((task) => task.id + 1))
    const task = { ...fields, id: nextId, status, completedAt }
    return id === undefined ? [...items, task] : items.map((entry) => entry.id === id ? task : entry)
  })
}

export function deleteTeamTask(code: string, actor: string, id: number) {
  updateTeamTasks(code, (team) => {
    if (team.leader !== actor) throw new Error('팀장만 작업을 삭제할 수 있습니다.')
    return (team.tasks ?? []).filter((task) => task.id !== id)
  })
}

export function setTeamTaskStatus(code: string, actor: string, id: number, status: TaskStatus) {
  updateTeamTasks(code, (team) => {
    const task = team.tasks?.find((entry) => entry.id === id)
    if (!task || task.assignee !== actor) {
      throw new Error('담당자만 상태를 변경할 수 있습니다.')
    }
    const completedAt = status === 'done' ? (task.completedAt ?? new Date().toISOString()) : undefined
    return (team.tasks ?? []).map((entry) => entry.id === id ? { ...entry, status, completedAt } : entry)
  })
}

export class PendingTeamPassError extends Error {
  readonly recipient: string

  constructor(recipient: string) {
    super('이 작업에 대기 중인 요청이 있습니다.')
    this.recipient = recipient
  }
}

export function requestTeamPass(code: string, taskId: number, from: string, to: string, message: string, senderCharacter?: CharacterId) {
  updateTeam(code, (team) => {
    const task = team.tasks?.find(({ id }) => id === taskId)
    if (!task || task.assignee !== from || task.status === 'done') throw new Error('패스를 요청할 수 없는 작업입니다.')
    if (!team.members.includes(to) || from === to) throw new Error('같은 팀의 다른 팀원을 선택해 주세요.')
    const passes = closeInactivePasses(team)
    const pending = passes.find((pass) => pass.taskId === taskId && pass.status === 'pending')
    if (pending) throw new PendingTeamPassError(pending.to)
    const pass: TeamPassRequest = {
      id: crypto.randomUUID(), taskId, title: task.title, dueDate: task.dueDate, importance: task.importance,
      from, to, message: message.trim(), status: 'pending', senderCharacter,
    }
    return { ...team, passes: [pass, ...passes] }
  })
}

export function respondToTeamPass(code: string, passId: string, actor: string, accept: boolean) {
  let applied = false
  updateTeam(code, (team) => {
    const tasks = team.tasks ?? []
    const passes = closeInactivePasses(team)
    const pass = passes.find(({ id }) => id === passId)
    if (!pass || pass.to !== actor) throw new Error('받은 사람만 응답할 수 있습니다.')
    if (pass.status !== 'pending') return { ...team, passes }
    applied = true
    const nextTasks = accept ? tasks.map((task) => task.id === pass.taskId ? { ...task, assignee: actor } : task) : tasks
    const nextPasses = passes.map((entry): TeamPassRequest => entry.id === passId
      ? { ...entry, status: accept ? 'accepted' : 'rejected', respondedAt: new Date().toISOString() } : entry)
    return { ...team, tasks: nextTasks, passes: closeInactivePasses({ ...team, tasks: nextTasks, passes: nextPasses }) }
  })
  return applied
}

export function renameTeamMember(previous: string, next: string) {
  const teams = readTeams()
  if (teams.some(({ members }) => members.includes(next))) {
    throw new Error('이 브라우저의 팀에서 이미 사용 중인 닉네임입니다.')
  }
  const rename = (name: string) => name === previous ? next : name
  writeTeams(teams.map((team) => ({
    ...team,
    leader: rename(team.leader),
    members: team.members.map(rename),
    tasks: team.tasks?.map((task) => ({ ...task, assignee: rename(task.assignee) })),
    passes: team.passes?.map((pass) => ({ ...pass, from: rename(pass.from), to: rename(pass.to) })),
  })))
}

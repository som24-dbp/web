// 서버 응답 타입 (server 저장소 Controller가 만드는 JSON 그대로, Notion "API 명세서" 기준)
// ID는 모두 십진 문자열, 날짜는 YYYY-MM-DD, 시각은 오프셋 포함 ISO 문자열이다.

export type Id = string

export type TodoStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED'
export type PlanItemResult = 'PENDING' | 'DONE' | 'NOT_DONE' | 'HANDED_OVER'
export type PassStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CLOSED'
export type SettleType = 'MANUAL' | 'AUTO'
export type TeamRole = 'LEADER' | 'MEMBER'
export type CharacterType = 'springSom' | 'summerSom' | 'autumnSom' | 'winterSom'
export type LevelChange = 'UP' | 'DOWN' | 'SAME'
export type PassDirection = 'RECEIVED' | 'SENT'

// 회원
export interface User {
  id: Id
  email: string
  nickname: string | null
  characterType: CharacterType | null
  setupDone: boolean
  level: number
  growthPoint: number
  streakDays: number
  lastSettledDate: string | null
}

export interface UserResponse {
  user: User
}

// 구글 로그인 응답은 성장 값 없이 기본 정보만 온다
export interface GoogleLoginResponse {
  user: Pick<User, 'id' | 'email' | 'nickname' | 'characterType' | 'setupDone'>
}

// 홈
export interface HomeResponse {
  character: {
    userId: Id
    nickname: string | null
    characterType: CharacterType | null
    level: number
    growthPoint: number
    streakDays: number
    levelMinPoint: number
    nextLevelPoint: number | null
  }
  today: {
    date: string
    planId: Id | null
    confirmed: boolean
    rest: boolean
    settled: boolean
    targetCount: number
    doneCount: number
    handoverCount: number
  }
  pendingPassCount: number
}

// 개인 투두·팀 작업 공통
export interface Todo {
  id: Id
  title: string
  description: string | null
  importance: number
  dueDate: string | null
  status: TodoStatus
  owner: { id: Id; nickname: string | null }
  category: Category | null
  team: { id: Id } | null
  createdAt: string
  completedAt: string | null
  priorityScore: number
  important: boolean
  inTodayPlan: boolean
}

export interface TodoInput {
  title: string
  description?: string | null
  importance?: number | null
  dueDate?: string | null
  categoryId?: Id | null
}

export interface TodoFilter {
  keyword?: string
  categoryId?: Id
  importance?: number
  status?: TodoStatus
}

export interface Category {
  id: Id
  name: string
}

// 오늘 계획
export interface PlanItem {
  id: Id
  todoId: Id | null
  teamId: Id | null
  title: string
  scoreSnapshot: number | null
  important: boolean
  addedLate: boolean
  result: PlanItemResult
  todoStatus: TodoStatus | null
}

export interface PlanCandidate {
  id: Id
  title: string
  importance: number
  dueDate: string | null
  status: TodoStatus
  priorityScore: number
  important: boolean
  inTodayPlan: boolean
  carried: boolean
  category: Category | null
  team: { id: Id; name: string } | null
}

export interface TodayPlan {
  planId: Id | null
  date: string
  rest: boolean
  confirmed: boolean
  confirmedAt: string | null
  settled: boolean
  items: PlanItem[]
  candidates: PlanCandidate[]
}

// 성적표 (목록에는 items가 없다)
export interface ReportItem {
  id: Id
  todoId: Id | null
  title: string
  scoreSnapshot: number | null
  important: boolean
  addedLate: boolean
  result: PlanItemResult
  carried: boolean
}

export interface DailyReportSummary {
  id: Id
  date: string
  rest: boolean
  confirmed: boolean
  targetCount: number
  doneCount: number
  importantCount: number
  importantDone: number
  handoverCount: number
  pointChange: number
  pointAfter: number
  streakAfter: number
  levelBefore: number
  levelAfter: number
  levelChange: LevelChange
  settleType: SettleType
  settledAt: string
}

export interface DailyReport extends DailyReportSummary {
  items: ReportItem[]
}

// 팀
export interface Team {
  id: Id
  name: string
  inviteCode: string
  createdAt: string
  myRole: TeamRole
  memberCount: number
  taskCount: number
  completedTaskCount: number
  leader: { id: Id; nickname: string | null }
}

export interface TeamMember {
  userId: Id
  nickname: string | null
  characterType: CharacterType | null
  joinedAt: string
}

export interface TeamDetail extends Team {
  members: TeamMember[]
  tasks: Todo[]
}

export interface TeamTaskInput {
  title: string
  description?: string | null
  importance?: number | null
  dueDate?: string | null
  assigneeId: Id
}

// 할 일 패스
export interface TaskPass {
  id: Id
  status: PassStatus
  message: string | null
  requestedAt: string
  respondedAt: string | null
  direction: PassDirection
  todo: { id: Id; title: string; status: TodoStatus }
  team: { id: Id; name: string } | null
  from: { id: Id; nickname: string | null }
  to: { id: Id; nickname: string | null }
}

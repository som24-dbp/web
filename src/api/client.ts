// 서버 API 공통 호출. 서버는 /somtodo/api/... (구글 로그인만 /somtodo/rest/...)에 있고
// 세션 쿠키로 로그인을 유지한다.

export type JsonRequestOptions = Omit<RequestInit, 'body'> & { body?: unknown }

// 서버 오류 응답 { code, message, details }
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: Record<string, unknown>

  constructor(status: number, code: string, message: string, details: Record<string, unknown> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export function isApiError(error: unknown, code?: string): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code)
}

// 로그인이 풀렸을 때(401 UNAUTHENTICATED) 실행할 동작. App에서 로그인 화면 이동을 등록한다.
let unauthenticatedHandler: (() => void) | null = null

export function onUnauthenticated(handler: (() => void) | null) {
  unauthenticatedHandler = handler
}

const API_BASE = '/somtodo/api/'
const REST_BASE = '/somtodo/rest/'

export function request<T = unknown>(path: string, options?: JsonRequestOptions): Promise<T> {
  return send<T>(API_BASE + path.replace(/^\/+/, ''), options)
}

// 구글 로그인처럼 /somtodo/rest 아래에 있는 API
export function restRequest<T = unknown>(path: string, options?: JsonRequestOptions): Promise<T> {
  return send<T>(REST_BASE + path.replace(/^\/+/, ''), options)
}

async function send<T>(url: string, { body, headers, ...options }: JsonRequestOptions = {}): Promise<T> {
  const requestHeaders = new Headers(headers)
  requestHeaders.set('Accept', 'application/json')

  if (body !== undefined) {
    requestHeaders.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(url, {
      ...options,
      credentials: 'include',
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', '서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.')
  }

  const content = await response.text()
  const data: unknown = content.trim() ? safeParse(content) : null

  if (!response.ok) {
    const error = toApiError(response.status, data)
    if (error.code === 'UNAUTHENTICATED' || error.code === 'USER_NOT_FOUND') {
      unauthenticatedHandler?.()
    }
    throw error
  }

  if (data === null && response.status !== 204) {
    throw new ApiError(response.status, 'INVALID_RESPONSE', '서버 응답 형식이 올바르지 않아요. 백엔드 주소를 확인해 주세요.')
  }
  return data as T
}

function safeParse(content: string): unknown {
  try {
    return JSON.parse(content)
  } catch {
    return null
  }
}

function toApiError(status: number, data: unknown): ApiError {
  const body = typeof data === 'object' && data !== null ? data as Record<string, unknown> : {}
  const code = typeof body.code === 'string' ? body.code : status === 401 ? 'UNAUTHENTICATED' : 'HTTP_' + status
  const message = typeof body.message === 'string' && body.message
    ? body.message
    : `요청에 실패했습니다 (HTTP ${status}).`
  const details = typeof body.details === 'object' && body.details !== null
    ? body.details as Record<string, unknown>
    : {}
  return new ApiError(status, code, message, details)
}

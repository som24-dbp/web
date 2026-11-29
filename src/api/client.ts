export type JsonRequestOptions = Omit<RequestInit, 'body'> & { body?: unknown }

export async function request(
  path: string,
  { body, headers, ...options }: JsonRequestOptions = {},
): Promise<unknown> {
  const requestHeaders = new Headers(headers)
  requestHeaders.set('Accept', 'application/json')

  if (body !== undefined) {
    requestHeaders.set('Content-Type', 'application/json')
  }

  const response = await fetch(`/somtodo/rest/${path.replace(/^\/+/, '')}`, {
    ...options,
    credentials: 'same-origin',
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null)
    const message = typeof data === 'object' && data !== null && 'message' in data
      && typeof data.message === 'string' && data.message
    throw Object.assign(
      new Error(message || `요청에 실패했습니다 (HTTP ${response.status}).`),
      { status: response.status },
    )
  }

  const content = await response.text()
  return content.trim() ? JSON.parse(content) : null
}

import { request, type JsonRequestOptions } from './client'

export function listTodos(options?: JsonRequestOptions) {
  return request('todo/list', options)
}

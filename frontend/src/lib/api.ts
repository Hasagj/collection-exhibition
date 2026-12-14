import type {
  Collection, CollectionDetail, ElementDetails, ElementInput, Kind, NamedElement,
  Note, Photo, PhotoDetail,
} from '../types/api'

async function request<T>(
  path: string,
  method = 'GET',
  body?: object,
  query?: Record<string, string | number>,
): Promise<T> {
  const params = new URLSearchParams()
  if (query) {
    for (const [key, value] of Object.entries(query)) params.set(key, String(value))
  }
  const url = '/api' + path + (params.size ? '?' + params.toString() : '')
  const multipart = body instanceof FormData
  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: body && !multipart ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
      body: multipart ? body : body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error(`Не удалось отправить запрос. ${method} ${path}`)
  }

  if (!response.ok) {
    const error = await response.json().catch(() => null)
    const message = typeof error?.message === 'string' ? error.message : response.statusText
    throw new Error(`HTTP ${response.status} · ${method} ${path}${message ? '\n' + message : ''}`)
  }

  if (response.status === 204) return undefined as T
  try {
    return await response.json() as T
  } catch {
    throw new Error(`Сервер вернул ответ в неожиданном формате. ${method} ${path}`)
  }
}

const collections = '/collections'
const within = (id: number) => `${collections}/${id}`

export const api = {
  collections: () => request<Collection[]>(collections),
  collection: (id: number) => request<CollectionDetail>(within(id)),
  saveCollection: (body: { name: string; description: string }, id?: number) =>
    request<CollectionDetail>(id == null ? collections : within(id), id == null ? 'POST' : 'PATCH', body),
  deleteCollection: (id: number) => request<Collection>(within(id), 'DELETE'),
  list: (id: number, kind: Exclude<Kind, 'notes'>) => request<NamedElement[]>(`${within(id)}/${kind}`),
  notes: (id: number) => request<Note[]>(`${within(id)}/notes`),
  detail: <K extends Kind>(id: number, kind: K, element: number) =>
    request<ElementDetails[K]>(`${within(id)}/${kind}/${element}`),
  save: (id: number, kind: Kind, body: ElementInput, element?: number) =>
    request<{ id: number }>(
      `${within(id)}/${kind}${element == null ? '' : '/' + element}`,
      element == null ? 'POST' : 'PATCH',
      body,
    ),
  delete: (id: number, kind: Kind, element: number) =>
    request<unknown>(`${within(id)}/${kind}/${element}`, 'DELETE'),
  photos: (id: number) => request<Photo[]>(`${within(id)}/photos`),
  photo: (id: number, photoId: number) => request<PhotoDetail>(`${within(id)}/photos/${photoId}`),
  photoContent: (id: number, photoId: number) => `/api${within(id)}/photos/${photoId}/content`,
  uploadPhoto: (id: number, file: File) => {
    const form = new FormData()
    form.set('file', file)
    return request<Photo>(`${within(id)}/photos/upload`, 'POST', form)
  },
  deletePhoto: (id: number, photoId: number) => request<Photo>(`${within(id)}/photos/${photoId}`, 'DELETE'),
  cardPhoto: (id: number, card: number, method: 'POST' | 'PUT' | 'DELETE', photoId: number, position?: number) =>
    request<Photo>(`${within(id)}/cards/${card}/photos/${photoId}`, method, undefined,
      position == null ? undefined : { position }),
  groupPhoto: (id: number, group: number, photoId?: number) =>
    request<Photo>(`${within(id)}/groups/${group}/photos${photoId == null ? '' : '/' + photoId}`, photoId == null ? 'DELETE' : 'POST'),
  groupCard: (id: number, group: number, method: 'POST' | 'PUT' | 'DELETE', card: number, position?: number) =>
    request<NamedElement>(`${within(id)}/groups/${group}/cards/${card}`, method, undefined,
      position == null ? undefined : { position }),
  noteElement: (id: number, note: number, method: 'POST' | 'DELETE', element: number) =>
    request<unknown>(`${within(id)}/notes/${note}/elements/${element}`, method),
}

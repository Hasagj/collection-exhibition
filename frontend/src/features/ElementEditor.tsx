import { useEffect, useRef } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { ErrorMessage, Panel, formData, text } from '../components/Common'
import { api } from '../lib/api'
import { labels } from '../lib/elements'
import { useLoad } from '../lib/state'
import type { Run } from '../lib/state'
import type { Element, ElementInput, Kind, NamedElement, PhotoDetail } from '../types/api'
import { CardPhotos, GroupContents, NoteLinks } from './Relations'

export function ElementEditor({ collectionId, kind, element, shelf, elements, actions, close, onDelete, onNoteLinkChange, noteLinkedIds = [], photoLibrary = [], photoLibraryReady = false }: {
  collectionId: number
  kind: Kind
  element?: Element
  shelf: NamedElement
  elements: Element[]
  actions: { run: Run; busy: boolean; version: number; refresh: () => void }
  close: () => void
  onDelete?: () => void
  onNoteLinkChange: (noteId: number, elementId: number, linked: boolean) => void
  noteLinkedIds?: number[]
  photoLibrary?: PhotoDetail[]
  photoLibraryReady?: boolean
}) {
  const placement = element?.placement
  const details = useLoad(
    () => element ? api.detail(collectionId, kind, element.id) : Promise.resolve(undefined),
    actions.version,
  )
  const savedDescription = details.data?.description ?? element?.description ?? ''
  const baseline = useRef({ name: element?.name ?? '', description: savedDescription })
  const values = useRef(baseline.current)
  const dirty = useRef(false)

  if (!dirty.current) {
    baseline.current = { name: element?.name ?? '', description: savedDescription }
    values.current = baseline.current
  }

  function trackChanges(event: ChangeEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget)
    values.current = {
      name: kind === 'notes' ? baseline.current.name : String(form.get('name') ?? ''),
      description: String(form.get('description') ?? ''),
    }
    dirty.current = values.current.name !== baseline.current.name
      || values.current.description !== baseline.current.description
  }

  function createUpdateBody(): ElementInput {
    const body: ElementInput = {}
    if (kind !== 'notes' && values.current.name !== baseline.current.name) body.name = values.current.name
    if (values.current.description !== baseline.current.description) body.description = values.current.description
    return body
  }

  const autosave = useRef<() => void>(() => {})
  autosave.current = () => {
    if (!element || !dirty.current) return
    const body = createUpdateBody()
    dirty.current = false
    if (Object.keys(body).length) {
      void actions.run(async () => { await api.save(collectionId, kind, body, element.id) })
    }
  }

  useEffect(() => () => autosave.current(), [element?.id])

  function save(event: FormEvent<HTMLFormElement>) {
    const values = formData(event)
    const body: ElementInput = element ? createUpdateBody() : {
      ...(kind !== 'notes' ? { name: text(values, 'name') } : {}),
      description: text(values, 'description'),
    }
    if (!element) body.shelfId = shelf.id
    dirty.current = false
    if (element && !Object.keys(body).length) {
      close()
      return
    }
    void actions.run(async () => {
      await api.save(collectionId, kind, body, element?.id)
      close()
    })
  }

  return <Panel title={element ? (kind === 'notes' ? labels[kind] : element.name) : `Создать: ${labels[kind].toLowerCase()}`} close={close}>
    <ErrorMessage message={details.error} />
    {element && !details.data && details.loading && <p role="status">Загрузка элемента…</p>}
    {(!element || details.data) && <form className="stack"
      key={placement ? JSON.stringify([placement, savedDescription]) : 'create'} onSubmit={save} onChange={trackChanges}>
      {kind !== 'notes' && <label>Название<input name="name" defaultValue={element?.name} maxLength={100} required /></label>}
      <label>{kind === 'notes' ? 'Текст заметки' : 'Описание'}
        <textarea name="description" defaultValue={savedDescription} rows={3}
          maxLength={{ cards: 1000, groups: 5000, shelves: 5000, notes: 2000 }[kind]} />
      </label>
      <p className="muted placement-location">{element ? `Полка: ${shelf.name}` : `Будет добавлено на полку «${shelf.name}»`}</p>
      <button className="primary" disabled={actions.busy || (Boolean(element) && (details.loading || Boolean(details.error)))}>{element ? 'Сохранить' : 'Создать'}</button>
    </form>}
    {element && details.data && 'photos' in details.data && <CardPhotos collectionId={collectionId}
      id={element.id} photos={details.data.photos} library={photoLibrary} {...actions} busy={actions.busy || details.loading || Boolean(details.error)} />}
    {element && details.data && 'cards' in details.data && <GroupContents collectionId={collectionId}
      id={element.id} elements={elements} cards={details.data.cards} library={photoLibrary}
      photoLibraryReady={photoLibraryReady} {...actions}
      busy={actions.busy || details.loading || Boolean(details.error)} />}
    {element && kind === 'notes' && <NoteLinks collectionId={collectionId} id={element.id} elements={elements}
      linkedIds={noteLinkedIds} onLinkChange={onNoteLinkChange} {...actions} />}
    {element && <button className="danger" disabled={actions.busy} onClick={onDelete}>Удалить</button>}
  </Panel>
}

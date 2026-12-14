import { useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { formData } from '../components/Common'
import { api } from '../lib/api'
import { labels } from '../lib/elements'
import type { Run } from '../lib/state'
import type { Element, NamedElement, Photo, PhotoDetail } from '../types/api'
import { photoName, PhotoPreview, PhotoUpload } from './PhotoLibrary'

type Props = { collectionId: number; id: number; run: Run; busy: boolean; version: number }
type PhotoOptions = { library: PhotoDetail[]; refresh: () => void }

function PositionButtons({ index, length, busy, move, remove }: {
  index: number; length: number; busy: boolean; move: (position: number) => void; remove: () => void
}) {
  return <div className="row">
    <button className="icon-button" type="button" disabled={busy || index === 0} onClick={() => move(index - 1)} aria-label="Поднять"><ArrowUp /></button>
    <button className="icon-button" type="button" disabled={busy || index === length - 1} onClick={() => move(index + 1)} aria-label="Опустить"><ArrowDown /></button>
    <button type="button" disabled={busy} onClick={remove}>Отвязать</button>
  </div>
}

export function CardPhotos({ collectionId, id, run, busy, photos, library, refresh }: Props & PhotoOptions & { photos: Photo[] }) {
  return <section className="relations">
    <h3>Фотографии карточки</h3>
    <ol className="item-list">
      {photos.map((photo, index) => <li key={photo.id}>
        <PhotoPreview collectionId={collectionId} photo={photo} />
        <PositionButtons index={index} length={photos.length} busy={busy}
          move={(position) => void run(async () => { await api.cardPhoto(collectionId, id, 'PUT', photo.id, position) })}
          remove={() => void run(async () => { await api.cardPhoto(collectionId, id, 'DELETE', photo.id) })} />
      </li>)}
    </ol>
    <PhotoForm collectionId={collectionId} busy={busy} run={run} refresh={refresh}
      available={library.filter((photo) => photo.cardId == null)}
      attach={(photoId) => api.cardPhoto(collectionId, id, 'POST', photoId, photos.length)} />
  </section>
}

function PhotoForm({ collectionId, available, busy, attach, run, refresh }: {
  collectionId: number; available: Photo[]; busy: boolean
  attach: (photoId: number) => Promise<unknown>; run: Run; refresh: () => void
}) {
  const [uploadVersion, setUploadVersion] = useState(0)
  return <>
    {available.length > 0 ? <form className="stack" onSubmit={(event) => {
      const form = event.currentTarget
      const photoId = Number(formData(event).get('photo'))
      if (available.some((photo) => photo.id === photoId)) void run(async () => {
        await attach(photoId)
        form.reset()
      })
    }}>
      <label>Фото из библиотеки<select name="photo" defaultValue="" required disabled={busy}>
        <option value="" disabled>Выбрать фото…</option>
        {available.map((photo) => <option key={photo.id} value={photo.id}>{photoName(photo)}</option>)}
      </select></label>
      <button disabled={busy}>Привязать выбранное фото</button>
    </form> : <p className="muted">Нет доступных фото для привязки</p>}
    <PhotoUpload key={uploadVersion} busy={busy} label="Загрузить и привязать" upload={(file) => run(async () => {
      const photo = await api.uploadPhoto(collectionId, file)
      setUploadVersion((value) => value + 1)
      try {
        await attach(photo.id)
      } catch (error) {
        refresh()
        throw new Error(`Фото загружено в библиотеку, но привязать его не удалось. ${String(error)}`)
      }
    })} />
  </>
}

export function GroupContents({ collectionId, id, run, busy, elements, cards, library, refresh, photoLibraryReady }: Props & PhotoOptions & {
  elements: Element[]
  cards: NamedElement[]
  photoLibraryReady: boolean
}) {
  const groupPhoto = library.find((photo) => photo.groupId === id)
  const available = elements.filter((item) => item.kind === 'cards' && !cards.some((card) => card.id === item.id))
  return <section className="relations">
    <h3>Карточки группы</h3>
    <ol className="item-list">
      {cards.map((card, index) => <li key={card.id}>
        <strong>{card.name}</strong>
        <PositionButtons index={index} length={cards.length} busy={busy}
          move={(position) => void run(async () => { await api.groupCard(collectionId, id, 'PUT', card.id, position) })}
          remove={() => void run(async () => { await api.groupCard(collectionId, id, 'DELETE', card.id) })} />
      </li>)}
    </ol>
    {available.length > 0 && <form className="stack" onSubmit={(event) => {
      const card = Number(formData(event).get('card'))
      if (card > 0) void run(async () => { await api.groupCard(collectionId, id, 'POST', card, cards.length) })
    }}>
      <label>Карточка<select name="card" required defaultValue=""><option value="" disabled>Выбрать…</option>
        {available.map((card) => <option key={card.id} value={card.id}>{card.name} (#{card.id})</option>)}
      </select></label>
      <button disabled={busy}>Добавить в группу</button>
    </form>}
    <h3>Фото группы</h3>
    {groupPhoto ? <>
      <PhotoPreview key={groupPhoto.id} collectionId={collectionId} photo={groupPhoto} />
      <button disabled={busy} onClick={() =>
        void run(async () => { await api.groupPhoto(collectionId, id) })}>Отвязать фото</button>
    </> : photoLibraryReady ? <PhotoForm collectionId={collectionId} busy={busy} run={run} refresh={refresh}
      available={library.filter((photo) => photo.groupId == null)}
      attach={(photoId) => api.groupPhoto(collectionId, id, photoId)} />
      : <p className="muted">Привязка доступна после загрузки библиотеки фото</p>}
  </section>
}

export function NoteLinks({ collectionId, id, run, busy, elements, linkedIds, onLinkChange }: Props & {
  elements: Element[]
  linkedIds: number[]
  onLinkChange: (noteId: number, elementId: number, linked: boolean) => void
}) {
  const [message, setMessage] = useState('')
  const linked = linkedIds.flatMap((linkedId) => {
    const item = elements.find((candidate) => candidate.id === linkedId)
    return item ? [item] : []
  })
  const available = elements.filter((item) => item.kind !== 'notes' && !linkedIds.includes(item.id))
  return <section className="relations">
    <h3>Связи заметки</h3>
    {linked.length > 0 ? <ol className="item-list">
      {linked.map((item) => <li key={item.id}>
        <strong>{labels[item.kind]} · {item.name} (#{item.id})</strong>
        <button type="button" disabled={busy} onClick={() => {
          setMessage('')
          void run(async () => {
            await api.noteElement(collectionId, id, 'DELETE', item.id)
            onLinkChange(id, item.id, false)
            setMessage('Связь удалена.')
          })
        }}>Отвязать</button>
      </li>)}
    </ol> : <p className="muted">У заметки пока нет связанных элементов.</p>}
    <form className="stack" onSubmit={(event) => {
      const target = Number(formData(event).get('element'))
      if (target <= 0) return
      setMessage('')
      void run(async () => {
        await api.noteElement(collectionId, id, 'POST', target)
        onLinkChange(id, target, true)
        setMessage('Элемент привязан.')
      })
    }}>
      <label>Добавить связь<select name="element" required defaultValue=""><option value="" disabled>Выбрать…</option>
        {available.map((item) => <option key={item.id} value={item.id}>{labels[item.kind]} · {item.name} (#{item.id})</option>)}
      </select></label>
      <button disabled={busy || !available.length}>Привязать</button>
      {message && <p role="status">{message}</p>}
    </form>
  </section>
}

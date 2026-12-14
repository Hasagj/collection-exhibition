import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { ErrorMessage, formData } from '../components/Common'
import { api } from '../lib/api'
import { useLoad } from '../lib/state'
import type { Run } from '../lib/state'
import type { Photo } from '../types/api'

export const photoName = (photo: Photo) => photo.path.split(/[\\/]/).pop() || `Фото №${photo.id}`

export function PhotoPreview({ collectionId, photo, alt = 'Фото коллекции' }: {
  collectionId: number; photo: Photo; alt?: string
}) {
  const [failed, setFailed] = useState(false)
  return failed
    ? <span className="muted photo-unavailable">Фото недоступно</span>
    : <img className="photo-preview" src={api.photoContent(collectionId, photo.id)} alt={alt}
      loading="lazy" draggable={false} onError={() => setFailed(true)} />
}

export function ElementPhotos({ collectionId, photos, name, select }: {
  collectionId: number; photos: Photo[]; name: string; select?: () => void
}) {
  const [photoId, setPhotoId] = useState(photos[0].id)
  const index = Math.max(0, photos.findIndex((photo) => photo.id === photoId))
  const photo = photos[index]
  const multiple = photos.length > 1
  function step(direction: number) {
    setPhotoId(photos[(index + direction + photos.length) % photos.length].id)
  }
  const image = <PhotoPreview key={photo.id} collectionId={collectionId} photo={photo} alt={name} />
  return <div className="element-photo-frame">
    {select ? <button className="element-photo-select" type="button" aria-label={`Выбрать «${name}»`} onClick={select}>
      {image}
    </button> : <div className="element-photo-select">{image}</div>}
    {multiple && <div className="photo-pages">
      <button type="button" aria-label="Предыдущее фото" onClick={() => step(-1)}><ChevronLeft /></button>
      <span aria-live="polite">{index + 1} / {photos.length}</span>
      <button type="button" aria-label="Следующее фото" onClick={() => step(1)}><ChevronRight /></button>
    </div>}
  </div>
}

export function PhotoUpload({ busy, upload, label = 'Загрузить фото' }: {
  busy: boolean; upload: (file: File) => Promise<void>; label?: string
}) {
  const [error, setError] = useState('')
  return <form className="stack" onSubmit={(event) => {
    const file = formData(event).get('file')
    if (!(file instanceof File) || !file.size) {
      setError('Выберите непустой файл')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Максимальный размер файла — 10 МБ')
      return
    }
    setError('')
    void upload(file)
  }}>
    <label>Файл фотографии
      <input name="file" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" required disabled={busy} />
    </label>
    <ErrorMessage message={error} />
    <button disabled={busy}>{label}</button>
  </form>
}

function PhotoInfo({ collectionId, photo, version }: { collectionId: number; photo: Photo; version: number }) {
  const result = useLoad(() => api.photo(collectionId, photo.id), version, photo.id)
  return <div>
    <PhotoPreview collectionId={collectionId} photo={photo} />
    <ErrorMessage message={result.error} />
    {result.data && <p className="muted">Карточка: {result.data.cardId ?? '—'} · Группа: {result.data.groupId ?? '—'}</p>}
  </div>
}

export function PhotoLibrary({ collectionId, run, busy, version }: {
  collectionId: number; run: Run; busy: boolean; version: number
}) {
  const result = useLoad(() => api.photos(collectionId), version)
  const [selected, setSelected] = useState<number>()
  const [uploadVersion, setUploadVersion] = useState(0)
  return <>
    <PhotoUpload key={uploadVersion} busy={busy} upload={(file) => run(async () => {
      const photo = await api.uploadPhoto(collectionId, file)
      setSelected(photo.id)
      setUploadVersion((value) => value + 1)
    })} />
    <ErrorMessage message={result.error} />
    {result.loading && <p className="muted" role="status">Загрузка списка фото…</p>}
    {result.data?.length === 0 && <p className="muted">Фотографий пока нет</p>}
    <ul className="item-list">
      {result.data?.map((photo) => <li key={photo.id}>
        <button className="path" type="button" aria-expanded={photo.id === selected}
          onClick={() => setSelected(photo.id === selected ? undefined : photo.id)}>{photoName(photo)}</button>
        {photo.id === selected && <div className="stack">
          <PhotoInfo collectionId={collectionId} photo={photo} version={version} />
          <button className="danger" disabled={busy} onClick={() => {
            if (window.confirm(`Удалить фото «${photoName(photo)}»?`)) void run(async () => {
              await api.deletePhoto(collectionId, photo.id)
              setSelected(undefined)
            })
          }}>Удалить фото</button>
        </div>}
      </li>)}
    </ul>
  </>
}

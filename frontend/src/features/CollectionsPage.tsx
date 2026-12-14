import { useEffect, useRef, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { ErrorMessage, formData, text } from '../components/Common'
import { api } from '../lib/api'
import { useActions, useLoad } from '../lib/state'
import type { Collection, CollectionDetail } from '../types/api'

export function CollectionsPage({ current, choose, onDeleted }: {
  current?: Collection
  choose: (value: Collection) => void
  onDeleted: (id: number) => void
}) {
  const actions = useActions()
  const { data, error, loading } = useLoad(api.collections, actions.version)
  const [editing, setEditing] = useState<'new' | CollectionDetail>()
  const [deleting, setDeleting] = useState<Collection>()
  const edited = editing === 'new' ? undefined : editing

  return <section className="preferences-page collections-page" aria-label="Коллекции">
    <div className="preferences-heading">
      <div><h2>Коллекции</h2><p>Выберите, создайте или удалите коллекцию</p></div>
      {editing == null && <button className="primary" onClick={() => setEditing('new')}><Plus />Новая коллекция</button>}
    </div>
    <ErrorMessage message={actions.error || error} />
    {loading && <p role="status" className="muted">Загрузка коллекций…</p>}
    {error && <button onClick={actions.refresh}>Повторить загрузку</button>}
    {!loading && data?.length === 0 && <p className="muted">Коллекций пока нет</p>}
    <ul className="collections-table">
      {data?.map((value) => <li className="collections-row" key={value.id}>
        <button className="collections-select" aria-current={current?.id === value.id ? 'true' : undefined}
          disabled={actions.busy} onClick={() => choose(value)}>
          <span className="collection-state" aria-hidden="true" />
          <span>{value.name}</span>
          {current?.id === value.id && <span className="current-label">Открыта</span>}
        </button>
        <button className="icon-button" aria-label={`Редактировать «${value.name}»`} disabled={actions.busy}
          onClick={() => void actions.run(async () => setEditing(await api.collection(value.id)))}><Pencil /></button>
        <button className="icon-button danger" aria-label={`Удалить «${value.name}»`}
          disabled={actions.busy} onClick={() => setDeleting(value)}><Trash2 /></button>
      </li>)}
    </ul>
    {editing != null && <form key={edited?.id ?? 'new'} className="collection-form" onSubmit={(event) => {
      const values = formData(event)
      void actions.run(async () => {
        const value = await api.saveCollection({ name: text(values, 'name'), description: text(values, 'description') }, edited?.id)
        setEditing(undefined)
        if (edited) actions.refresh()
        else choose(value)
      })
    }}>
      <h3>{edited ? 'Редактировать коллекцию' : 'Новая коллекция'}</h3>
      <label>Название<input name="name" autoFocus defaultValue={edited?.name} maxLength={100} required /></label>
      <label>Описание<textarea name="description" defaultValue={edited?.description ?? ''} maxLength={10000} rows={3} /></label>
      <div className="row">
        <button className="primary" disabled={actions.busy}>{edited ? 'Сохранить' : 'Создать'}</button>
        <button type="button" disabled={actions.busy} onClick={() => setEditing(undefined)}>Отмена</button>
      </div>
    </form>}
    {deleting && <DeleteCollection collection={deleting} busy={actions.busy}
      close={() => setDeleting(undefined)} confirm={() => {
        const { id } = deleting
        setDeleting(undefined)
        void actions.run(async () => {
          await api.deleteCollection(id)
          onDeleted(id)
        })
      }} />}
  </section>
}

function DeleteCollection({ collection, busy, close, confirm }: {
  collection: Collection
  busy: boolean
  close: () => void
  confirm: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    if (!node) return
    node.showModal()
    return () => node.close()
  }, [])

  return <dialog ref={dialog} className="confirm-dialog" aria-labelledby="delete-collection-title"
    onCancel={(event) => { event.preventDefault(); close() }}>
    <h2 id="delete-collection-title">Вы точно хотите удалить коллекцию?</h2>
    <p>{collection.name}</p>
    <div className="row">
      <button className="danger" disabled={busy} onClick={confirm}>Да</button>
      <button autoFocus onClick={close}>Нет</button>
    </div>
  </dialog>
}

import { useLayoutEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import type { Element, NamedElement, Photo } from '../types/api'
import { ElementPhotos, PhotoPreview } from './PhotoLibrary'

export type ViewableElement = (Element | (NamedElement & { kind: 'shelves'; description: null })) & {
  kind: 'cards' | 'groups' | 'shelves'
}

export function FullscreenViewer({ collectionId, item, group, shelf, photos, notes, members, children,
  open, back, close }: {
  collectionId: number
  item: ViewableElement
  group?: Element
  shelf?: NamedElement
  photos: Map<number, Photo[]>
  notes: string[]
  members: (id: number) => Element[]
  children: (id: number) => Element[]
  open: (id: number) => void
  back?: () => void
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    const node = dialog.current
    if (!node) return
    node.showModal()
    return () => node.close()
  }, [])

  useLayoutEffect(() => {
    dialog.current?.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [item.id])

  function cardGrid(cards: Element[]) {
    if (!cards.length) return <p className="muted">Нет карточек</p>
    return <ul className="viewer-grid">
      {cards.map((card) => {
        const photo = photos.get(card.id)?.[0]
        return <li key={card.id}>
          <article className="element cards group-card viewer-tile">
            <header className="element-top viewer-element-top"><span>{card.name}</span></header>
            {photo ? <div className="element-photo-frame viewer-thumbnail">
              <PhotoPreview key={photo.id} collectionId={collectionId} photo={photo} alt="" />
            </div> : card.description && <div className="element-content natural-description">
              <p className="element-description">{card.description}</p>
            </div>}
            <button className="viewer-tile-open" type="button" aria-label={card.name} onClick={() => open(card.id)} />
          </article>
        </li>
      })}
    </ul>
  }

  function shelfContents() {
    const contents = children(item.id)
    const groups = contents.filter((child) => child.kind === 'groups')
    const cards = contents.filter((child) => child.kind === 'cards')
    const shelves = contents.filter((child) => child.kind === 'shelves')
    return <>
      {groups.map((section) => <section className="viewer-section" key={section.id}>
        <h3 className="element-top viewer-element-top viewer-group-heading">
          <button className="viewer-group-button" type="button" onClick={() => open(section.id)}>{section.name}</button>
        </h3>
        {cardGrid(members(section.id))}
      </section>)}
      {cards.length > 0 && <section className="viewer-section">
        {groups.length > 0 && <h3>Карточки без группы</h3>}
        {cardGrid(cards)}
      </section>}
      {shelves.length > 0 && <section className="viewer-section">
        <h3>Вложенные полки</h3>
        <div className="row">{shelves.map((child) => <button key={child.id}
          type="button" onClick={() => open(child.id)}>{child.name}</button>)}</div>
      </section>}
      {!groups.length && !cards.length && !shelves.length && <p className="muted">На полке пока нет карточек, групп или полок</p>}
    </>
  }

  const isCard = item.kind === 'cards'
  const cardPhotos = photos.get(item.id)
  const groupPhoto = item.kind === 'groups' ? photos.get(item.id)?.[0] : undefined
  const dimensions = item.placement?.dimensions
  const ratio = dimensions && dimensions.height > 0 && dimensions.width > 0 ? dimensions.width / dimensions.height : 1
  return <dialog ref={dialog} className={`fullscreen-viewer${isCard ? ' fullscreen-card-viewer' : ''}`}
    aria-labelledby="fullscreen-title" onCancel={(event) => { event.preventDefault(); close() }}
    onClick={(event) => { if (event.target === event.currentTarget) close() }}>
    <div className="viewer-controls">
      {back && <button className="icon-button" type="button" onClick={back} aria-label="Назад"><ArrowLeft /></button>}
      <button className="icon-button" type="button" onClick={close} aria-label="Закрыть полноэкранный просмотр"><X /></button>
    </div>
    {isCard ? <div className="viewer-card" style={{ '--card-ratio': ratio } as CSSProperties} key={item.id}>
      <article className="element cards viewer-card-surface">
        <header className="element-top viewer-element-top viewer-card-heading">
          <h2 id="fullscreen-title" ref={heading} tabIndex={-1}>{item.name}</h2>
        </header>
        {cardPhotos?.length ? <ElementPhotos collectionId={collectionId} photos={cardPhotos} name={item.name} /> : null}
        {item.description && <div className="element-content natural-description viewer-card-description">
          <p className="element-description">{item.description}</p>
        </div>}
        {(group || shelf) && <nav className="row viewer-parents" aria-label="Расположение карточки">
          {group && <button type="button" onClick={() => open(group.id)}>Группа: {group.name}</button>}
          {shelf && <button type="button" onClick={() => open(shelf.id)}>Полка: {shelf.name}</button>}
        </nav>}
        {renderNotes()}
      </article>
    </div> : <article className="viewer-container" key={item.id}>
      <header className={`viewer-container-header${groupPhoto ? ' with-group-photo' : ''}`}>
        {groupPhoto && <div className="viewer-group-photo">
          <PhotoPreview key={groupPhoto.id} collectionId={collectionId} photo={groupPhoto} alt={`Фото группы «${item.name}»`} />
        </div>}
        <div className="viewer-heading">
          <h2 id="fullscreen-title" ref={heading} tabIndex={-1}>{item.name}</h2>
          {item.description && <p className="viewer-description">{item.description}</p>}
        </div>
      </header>
      {item.kind === 'groups' && cardGrid(members(item.id))}
      {item.kind === 'shelves' && shelfContents()}
      {renderNotes()}
    </article>}
  </dialog>

  function renderNotes() {
    if (!notes.length) return null
    return <section className="viewer-section viewer-notes">
      <h3>Связанные заметки</h3>
      <ul>{notes.map((note, index) => <li key={index}>{note}</li>)}</ul>
    </section>
  }
}

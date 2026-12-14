import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { ChevronDown, Images, Plus, Square, X } from 'lucide-react'
import { ErrorMessage, Panel } from '../components/Common'
import { api } from '../lib/api'
import { kinds, labels, placed } from '../lib/elements'
import { useActions, useLoad } from '../lib/state'
import type { Coordinates, Dimensions, Element, Kind, NamedElement, Photo, PhotoDetail } from '../types/api'
import { ElementEditor } from './ElementEditor'
import { FullscreenViewer } from './FullscreenViewer'
import type { ViewableElement } from './FullscreenViewer'
import { ElementPhotos, PhotoLibrary } from './PhotoLibrary'

type Inspector = { view: 'photos' } | { view: 'create'; kind: Kind; shelfId: number } | { view: 'element'; id: number }
type Gesture = {
  mode: 'move' | 'resize'
  id: number
  sourceGroupId?: number
  pointerId: number
  edge?: string
  start: Coordinates
  originPosition: Coordinates
  position: Coordinates
  dimensions: Dimensions
  startDimensions: Dimensions
  pointer: Coordinates
  moved: boolean
}
type Pan = { pointerId: number; start: Coordinates; scroll: Coordinates; node: HTMLDivElement }
type BoardPosition = Coordinates & Dimensions
type ConnectionLine = { noteId: number; elementId: number; path: string }
type GroupLayout = { width: number; height: number; visible: Element[]; cards: Element[]; positions: Map<number, Coordinates>; dimensions: Map<number, Dimensions> }
type ContentMeasure = { frameHeight: number; flowHeight: number; titleWidth: number; clipped: boolean }
type Clipboard = { item: Element; cut: boolean; elements: Element[]; groups: { groupId: number; cardIds: number[] }[]; links: Record<number, number[]> }

const createLabels: Record<Kind, string> = {
  cards: 'Создать карточку', groups: 'Создать группу', shelves: 'Создать полку', notes: 'Создать заметку',
}
const HANDLE_EDGES = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
const GROUP_GAP = 8
const GROUP_INSET = 12
const GROUP_HEADER = 40
const PHOTO_SPACE = 224
const SHELF_CONTENT_HEADER = GROUP_HEADER
const SHELF_DESCRIPTION_SPACE = 48
const GROUP_CARD_SIZE: Dimensions = { width: 200, height: 320 }
const MIN_ZOOM = 25
const MAX_ZOOM = 200
const ZOOM_STEP = 25
const offsetPoint = (point: Coordinates, origin: Coordinates) => ({ x: point.x + origin.x, y: point.y + origin.y })
const localPoint = (point: Coordinates, origin: Coordinates) => ({ x: point.x - origin.x, y: point.y - origin.y })
const samePoint = (a: Coordinates, b: Coordinates) => a.x === b.x && a.y === b.y
const shelfContentTop = (shelf: { description?: string | null; placement?: unknown }, descriptionHeight = 0) =>
  shelf.placement ? SHELF_CONTENT_HEADER + (shelf.description ? Math.max(SHELF_DESCRIPTION_SPACE, descriptionHeight) : 0) : 0

function fitOnShelf(shelf: NamedElement, point: Coordinates, size: Dimensions, topInset = 0): Coordinates {
  const bounds = shelf.placement?.dimensions
  const availableHeight = bounds ? bounds.height - topInset : undefined
  if (bounds && (size.width > bounds.width || size.height > availableHeight!)) {
    throw new Error('Элемент не помещается на этой полке')
  }
  return {
    x: Math.max(0, bounds ? Math.min(point.x, bounds.width - size.width) : point.x),
    y: Math.max(0, bounds ? Math.min(point.y, availableHeight! - size.height) : point.y),
  }
}

function readNoteLinks(collectionId: number): Record<number, number[]> {
  try {
    return JSON.parse(localStorage.getItem(`collection-note-links-${collectionId}`) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

function groupLayout(group: Element, cards: Element[], expanded: boolean, measures: Map<number, ContentMeasure>,
  photos: Map<number, Photo[]>, selectedCardId?: number, selectedGroup = false): GroupLayout {
  const cardWidth = GROUP_CARD_SIZE.width
  const selectedCard = cards.find((card) => card.id === selectedCardId)
  const baseWidth = Math.max(group.placement.dimensions.width, GROUP_INSET * 2 + cardWidth * 3 + GROUP_GAP * 2)
  const columns = Math.max(3, Math.floor((baseWidth - GROUP_INSET * 2 + GROUP_GAP) / (cardWidth + GROUP_GAP)))
  const columnWidths = Array.from({ length: columns }, () => cardWidth)
  const selectedIndex = selectedCard ? cards.indexOf(selectedCard) : -1
  if (selectedCard) columnWidths[selectedIndex % columns] = Math.max(cardWidth, measures.get(selectedCard.id)?.titleWidth ?? cardWidth)
  const width = Math.max(baseWidth, selectedGroup ? measures.get(group.id)?.titleWidth ?? 0 : 0,
    GROUP_INSET * 2 + columnWidths.reduce((sum, value) => sum + value, 0) + GROUP_GAP * (columns - 1))
  const groupDescriptionHeight = group.description
    ? Math.max(SHELF_DESCRIPTION_SPACE, measures.get(group.id)?.flowHeight ?? 0)
    : 0
  const headerHeight = GROUP_HEADER + (photos.has(group.id) ? PHOTO_SPACE : 0) + groupDescriptionHeight
  const dimensions = new Map<number, Dimensions>()
  for (const [index, card] of cards.entries()) {
    dimensions.set(card.id, {
      width: columnWidths[index % columns],
      height: card.id === selectedCardId
        ? Math.max(GROUP_CARD_SIZE.height, GROUP_HEADER + (photos.has(card.id) ? PHOTO_SPACE : 0)
          + (measures.get(card.id)?.flowHeight ?? 0) + 4)
        : GROUP_CARD_SIZE.height,
    })
  }
  const rowsAllowed = Math.max(1, Math.floor((group.placement.dimensions.height - headerHeight - GROUP_INSET * 2 + GROUP_GAP)
    / (GROUP_CARD_SIZE.height + GROUP_GAP)))
  const rowsNeeded = Math.ceil(cards.length / columns)
  const rows = expanded ? Math.max(1, rowsNeeded) : rowsAllowed
  const visible = cards.slice(0, rows * columns)
  const rowHeights = Array.from({ length: Math.ceil(visible.length / columns) }, (_, row) =>
    Math.max(...visible.slice(row * columns, (row + 1) * columns).map((card) =>
      dimensions.get(card.id)!.height)))
  const heightFor = (rows: number) => Math.max(group.placement.dimensions.height,
    headerHeight + GROUP_INSET * 2 + rowHeights.slice(0, rows).reduce((sum, rowHeight) => sum + rowHeight, 0)
      + Math.max(0, rows - 1) * GROUP_GAP)
  const height = cards.length ? heightFor(rowHeights.length)
    : Math.max(group.placement.dimensions.height, headerHeight + GROUP_INSET * 2)
  const positions = new Map<number, Coordinates>()
  cards.forEach((card, index) => positions.set(card.id, {
    x: GROUP_INSET + columnWidths.slice(0, index % columns).reduce((sum, value) => sum + value + GROUP_GAP, 0),
    y: headerHeight + GROUP_INSET + rowHeights.slice(0, Math.floor(index / columns)).reduce((sum, rowHeight) => sum + rowHeight, 0)
      + Math.floor(index / columns) * GROUP_GAP,
  }))
  return { width, height, visible, cards, positions, dimensions }
}

function connectionPath(from: BoardPosition, to: BoardPosition) {
  const ax = from.x + from.width / 2
  const ay = from.y + from.height / 2
  const bx = to.x + to.width / 2
  const by = to.y + to.height / 2
  const dx = bx - ax
  const dy = by - ay
  if (dx === 0 && dy === 0) return `M ${ax} ${ay} L ${bx} ${by}`
  const sourceScale = Math.min((from.width / 2) / Math.max(Math.abs(dx), 0.001), (from.height / 2) / Math.max(Math.abs(dy), 0.001))
  const targetScale = Math.min((to.width / 2) / Math.max(Math.abs(dx), 0.001), (to.height / 2) / Math.max(Math.abs(dy), 0.001))
  return `M ${ax + dx * sourceScale} ${ay + dy * sourceScale} L ${bx - dx * targetScale} ${by - dy * targetScale}`
}

export function Workspace({ collectionId, managementOpen, setManagementOpen, clearSelectionSignal, shortcutsEnabled, waterEffects }: {
  collectionId: number
  managementOpen: boolean
  setManagementOpen: (open: boolean) => void
  clearSelectionSignal: number
  shortcutsEnabled: boolean
  waterEffects: boolean
}) {
  const [inspector, setInspector] = useState<Inspector>()
  const [viewerHistory, setViewerHistory] = useState<number[]>([])
  const [gesture, setGesture] = useState<Gesture>()
  const [zoom, setZoom] = useState(100)
  const [ripple, setRipple] = useState<(Coordinates & { id: number })>()
  const [contentMeasures, setContentMeasures] = useState<Map<number, ContentMeasure>>(() => new Map())
  const measureContent = useRef<() => void>(() => {})
  const scale = zoom / 100
  const [savedLinks, setNoteLinks] = useState(() => readNoteLinks(collectionId))
  const clipboard = useRef<Clipboard | undefined>(undefined)
  const [cutId, setCutId] = useState<number>()
  const keyboardHandler = useRef<(event: KeyboardEvent) => void>(() => {})
  const canvasRef = useRef<HTMLDivElement>(null)
  const pointer = useRef<Coordinates | undefined>(undefined)
  const suppressClick = useRef(false)
  const pan = useRef<Pan | undefined>(undefined)
  const actions = useActions()
  const photoDetails = useLoad(async () => {
    const photos = await api.photos(collectionId)
    const details: PhotoDetail[] = []
    let error = ''
    for (let start = 0; start < photos.length; start += 8) {
      const batch = await Promise.allSettled(photos.slice(start, start + 8).map((photo) => api.photo(collectionId, photo.id)))
      for (const result of batch) {
        if (result.status === 'fulfilled') details.push(result.value)
        else if (!error) error = String(result.reason)
      }
    }
    return { details, error }
  }, actions.version, collectionId)
  const result = useLoad(async () => {
    const [shelves, cards, groups, notes] = await Promise.all([
      api.list(collectionId, 'shelves'), api.list(collectionId, 'cards'),
      api.list(collectionId, 'groups'), api.notes(collectionId),
    ])
    const [cardDetails, groupDetails, shelfDetails] = await Promise.all([
      Promise.all(cards.map((card) => api.detail(collectionId, 'cards', card.id))),
      Promise.all(groups.map((group) => api.detail(collectionId, 'groups', group.id))),
      Promise.all(shelves.filter((shelf) => shelf.placement).map((shelf) => api.detail(collectionId, 'shelves', shelf.id))),
    ])
    return {
      shelves,
      elements: [
        ...placed(cardDetails, 'cards'), ...placed(groupDetails, 'groups'), ...placed(shelfDetails, 'shelves'), ...placed(notes, 'notes'),
      ],
      groupCards: groupDetails.map((group) => ({ groupId: group.id, cardIds: group.cards.map((card) => card.id) })),
      cardPhotos: cardDetails.filter((card) => card.photos.length > 0).map((card) => [card.id, card.photos] as const),
      notes,
    }
  }, actions.version, collectionId)

  useEffect(() => {
    setInspector(undefined)
  }, [clearSelectionSignal])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => keyboardHandler.current(event)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(`collection-note-links-${collectionId}`, JSON.stringify(savedLinks))
    } catch {
      // Links are still available for the current session.
    }
  }, [collectionId, savedLinks])

  measureContent.current = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const next = new Map<number, ContentMeasure>()
    for (const article of canvas.querySelectorAll<HTMLElement>('.element[data-element-id]')) {
      const id = Number(article.dataset.elementId)
      const title = article.querySelector<HTMLElement>(':scope > .element-top > .element-title')
      const frame = article.querySelector<HTMLElement>(':scope > .element-content')
      const description = frame?.querySelector<HTMLElement>('.element-description')
      let frameHeight = 0
      let flowHeight = 0
      let clipped = false
      if (frame && description) {
        const frameStyle = getComputedStyle(frame)
        const descriptionStyle = getComputedStyle(description)
        const clone = description.cloneNode(true) as HTMLElement
        const contentWidth = Math.max(0, frame.clientWidth
          - parseFloat(frameStyle.paddingLeft) - parseFloat(frameStyle.paddingRight)
          - parseFloat(frameStyle.borderLeftWidth) - parseFloat(frameStyle.borderRightWidth))
        Object.assign(clone.style, {
          position: 'fixed', visibility: 'hidden', display: 'block', width: `${contentWidth}px`,
          height: 'auto', maxHeight: 'none', overflow: 'visible', font: descriptionStyle.font,
          lineHeight: descriptionStyle.lineHeight, whiteSpace: descriptionStyle.whiteSpace,
          overflowWrap: descriptionStyle.overflowWrap,
        })
        document.body.appendChild(clone)
        const textHeight = clone.getBoundingClientRect().height
        clone.remove()
        frameHeight = Math.ceil(textHeight + parseFloat(frameStyle.paddingTop) + parseFloat(frameStyle.paddingBottom)
          + parseFloat(frameStyle.borderTopWidth) + parseFloat(frameStyle.borderBottomWidth))
        flowHeight = frameHeight + parseFloat(frameStyle.marginTop) + parseFloat(frameStyle.marginBottom)
        clipped = frame.scrollHeight > frame.clientHeight + 1
      }
      const header = title?.parentElement
      const headerStyle = header ? getComputedStyle(header) : undefined
      const viewerButton = header?.querySelector<HTMLElement>('.fullscreen-toggle')
      const titleWidth = title && headerStyle ? Math.ceil(title.scrollWidth
        + parseFloat(headerStyle.paddingLeft) + parseFloat(headerStyle.paddingRight)
        + (viewerButton ? viewerButton.offsetWidth + parseFloat(headerStyle.columnGap) : 0) + 4) : 0
      next.set(id, { frameHeight, flowHeight, titleWidth, clipped })
    }
    setContentMeasures((current) => {
      if (current.size === next.size && [...next].every(([id, nextValue]) => {
        const previous = current.get(id)
        return previous && previous.frameHeight === nextValue.frameHeight && previous.flowHeight === nextValue.flowHeight
          && previous.titleWidth === nextValue.titleWidth && previous.clipped === nextValue.clipped
      })) return current
      return next
    })
  }

  useLayoutEffect(() => measureContent.current())
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const observer = new ResizeObserver(() => measureContent.current())
    const nodes = canvas.querySelectorAll<HTMLElement>('.element[data-element-id], .element-content, .element-title')
    nodes.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [collectionId, inspector, result.data])

  const close = () => setInspector(undefined)
  const loaded = result.data
  if (!loaded) return <section className="box">
    <ErrorMessage message={result.error} />
    {result.loading && <p role="status">Загрузка коллекции…</p>}
    {result.error && <button onClick={actions.refresh}>Повторить загрузку</button>}
  </section>
  const data = loaded
  const photoLibrary = photoDetails.data?.details ?? []
  const elementPhotos = new Map<number, Photo[]>(data.cardPhotos)
  for (const photo of photoLibrary) {
    if (photo.groupId != null) elementPhotos.set(photo.groupId, [photo])
  }
  const elementsById = new Map(data.elements.map((item) => [item.id, item]))
  const noteLinks = Object.fromEntries(data.notes.map((note) => [
    note.id, (note.elementIds ?? savedLinks[note.id] ?? []).filter((id) => elementsById.has(id)),
  ]))

  const root = data.shelves.find((item) => item.placement == null)
  const shelf = root
  const groupForCard = new Map(data.groupCards.flatMap(({ groupId, cardIds }) => cardIds.map((id) => [id, groupId] as const)))
  const selected = inspector?.view === 'element' ? elementsById.get(inspector.id) : undefined
  const cardsById = new Map(data.elements.filter((item) => item.kind === 'cards').map((item) => [item.id, item]))
  const groupsById = new Map(data.elements.filter((item) => item.kind === 'groups').map((item) => [item.id, item]))
  const linkedTargets = new Set(Object.values(noteLinks).filter((ids) => ids.includes(selected?.id ?? -1)).flat())
  const childrenByShelf = new Map<number, Element[]>()
  for (const item of data.elements) {
    if (groupForCard.has(item.id)) continue
    const shelfId = item.placement.shelfId
    const siblings = childrenByShelf.get(shelfId) ?? []
    siblings.push(item)
    childrenByShelf.set(shelfId, siblings)
  }
  const shelfChildren = (id: number) => childrenByShelf.get(id) ?? []
  const viewerId = viewerHistory.at(-1)
  const viewedItem = viewerId == null ? undefined : elementsById.get(viewerId)
  let viewerItem: ViewableElement | undefined
  if (viewedItem && viewedItem.kind !== 'notes') viewerItem = { ...viewedItem, kind: viewedItem.kind }
  else if (root && root.id === viewerId) viewerItem = { ...root, kind: 'shelves', description: null }
  const viewerGroup = viewerItem?.kind === 'cards' ? groupsById.get(groupForCard.get(viewerItem.id) ?? -1) : undefined
  const viewerShelfId = viewerItem?.kind === 'cards' ? viewerGroup?.placement.shelfId ?? viewerItem.placement?.shelfId : undefined
  const viewerShelf = data.shelves.find((candidate) => candidate.id === viewerShelfId)
  const viewerNotes = viewerItem ? data.notes.filter((note) =>
    (note.elementIds ?? savedLinks[note.id] ?? []).includes(viewerItem.id) && note.description?.trim())
    .map((note) => note.description!) : []
  function groupMembers(id: number) {
    return (data.groupCards.find((group) => group.groupId === id)?.cardIds ?? [])
      .flatMap((cardId) => {
        const card = cardsById.get(cardId)
        return card ? [card] : []
      })
  }
  const children = root ? shelfChildren(root.id) : []
  const contentTop = (item: Element) => shelfContentTop(item, contentMeasures.get(item.id)?.flowHeight ?? 0)
  const shelfInset = (id: number, fallbackDescription?: string | null) => {
    if (root?.id === id) return 0
    const item = elementsById.get(id)
    return item ? contentTop(item) : SHELF_CONTENT_HEADER + (fallbackDescription ? SHELF_DESCRIPTION_SPACE : 0)
  }
  const groupContent = new Map(data.groupCards.map(({ groupId, cardIds }) => {
    const group = groupsById.get(groupId)
    const cards = cardIds.flatMap((id) => cardsById.has(id) ? [cardsById.get(id)!] : [])
    const active = gesture?.id === groupId && gesture.mode === 'resize' && gesture.moved ? gesture : undefined
    const displayedGroup = group && active ? {
      ...group, placement: { ...group.placement, dimensions: active.dimensions },
    } : group
    const selectedCardId = cards.some((card) => card.id === selected?.id) ? selected!.id : undefined
    return [groupId, displayedGroup ? groupLayout(displayedGroup, cards, selected?.id === groupId
      || linkedTargets.has(groupId) || cards.some((card) => card.id === selected?.id || linkedTargets.has(card.id)),
    contentMeasures, elementPhotos, selectedCardId, selected?.id === groupId) : undefined] as const
  }))

  // A shelf temporarily grows visually when a nested group expands.
  function displaySize(item: Element, ancestors = new Set<number>()): Dimensions {
    const active = gesture?.id === item.id && gesture.mode === 'resize' && gesture.moved ? gesture : undefined
    const layout = groupContent.get(item.id)
    if (layout) return { width: layout.width, height: layout.height }
    const dimensions = active?.dimensions ?? item.placement.dimensions
    const measure = contentMeasures.get(item.id)
    const titleWidth = selected?.id === item.id ? measure?.titleWidth ?? 0 : 0
    let width = Math.max(dimensions.width, titleWidth)
    const photoSpace = elementPhotos.has(item.id) ? PHOTO_SPACE : 0
    let height = Math.max(dimensions.height, photoSpace ? GROUP_HEADER + photoSpace + (item.description ? 56 : 4) : 0)
    if (item.kind === 'cards' && selected?.id === item.id && measure) {
      height = Math.max(height, GROUP_HEADER + photoSpace + measure.flowHeight + 4)
    } else if (item.kind !== 'cards' && item.description && measure) {
      height = Math.max(height, GROUP_HEADER + photoSpace + measure.flowHeight + 4)
    }
    if (item.kind !== 'shelves' || ancestors.has(item.id)) return { width, height }
    const visited = new Set(ancestors).add(item.id)
    return shelfChildren(item.id).reduce((size, child) => {
      const childSize = displaySize(child, visited)
      const point = child.placement.coordinates
      return { width: Math.max(size.width, point.x + childSize.width),
        height: Math.max(size.height, contentTop(item) + point.y + childSize.height) }
    }, { width, height })
  }
  function inspect(id: number) {
    setInspector({ view: 'element', id })
    setManagementOpen(true)
  }

  function shelfAt(hit: globalThis.Element | null) {
    const target = hit?.closest<HTMLElement>('[data-drop-shelf]')
    return data.shelves.find((candidate) => candidate.id === Number(target?.dataset.dropShelf)) ?? root
  }

  async function moveItem(item: Element, target: NamedElement, point: Coordinates, groupId?: number, position?: number) {
    if (item.kind === 'shelves' && isDescendantShelf(target.id, item.id)) {
      throw new Error('Полку нельзя поместить внутрь неё самой')
    }
    const before = item.placement
    const coordinates = fitOnShelf(target, point, before.dimensions, shelfInset(target.id))
    const oldGroupId = groupForCard.get(item.id)
    const oldIndex = data.groupCards.find((group) => group.groupId === oldGroupId)?.cardIds.indexOf(item.id)
    const reparent = target.id !== before.shelfId
    const moved = reparent || !samePoint(coordinates, before.coordinates)
    let placementSaved = false
    let detached = false
    const movedCards: Element[] = []
    try {
      if (moved) {
        await api.save(collectionId, item.kind, { ...(reparent ? { shelfId: target.id } : {}), coordinates }, item.id)
        placementSaved = true
      }
      if (item.kind === 'groups' && reparent) {
        const members = data.groupCards.find((group) => group.groupId === item.id)?.cardIds ?? []
        for (const id of members) {
          const card = cardsById.get(id)
          if (!card || card.placement.shelfId === target.id) continue
          const cardPoint = fitOnShelf(target, coordinates, card.placement.dimensions, shelfInset(target.id))
          await api.save(collectionId, 'cards', { shelfId: target.id, coordinates: cardPoint }, card.id)
          movedCards.push(card)
        }
      }
      if (oldGroupId != null && oldGroupId !== groupId) {
        await api.groupCard(collectionId, oldGroupId, 'DELETE', item.id)
        detached = true
      }
      if (groupId != null && oldGroupId !== groupId) {
        await api.groupCard(collectionId, groupId, 'POST', item.id, position)
      }
    } catch (error) {
      try {
        for (const card of movedCards.reverse()) {
          await api.save(collectionId, 'cards', {
            shelfId: card.placement.shelfId, coordinates: card.placement.coordinates,
          }, card.id)
        }
        if (placementSaved) await api.save(collectionId, item.kind, {
          ...(reparent ? { shelfId: before.shelfId } : {}), coordinates: before.coordinates,
        }, item.id)
        if (detached && oldGroupId != null) await api.groupCard(collectionId, oldGroupId, 'POST', item.id, oldIndex)
      } catch {
        actions.refresh()
      }
      throw error
    }
  }

  function shelfOrigin(id: number): Coordinates {
    let x = 0, y = 0
    const seen = new Set<number>()
    let current = data.shelves.find((candidate) => candidate.id === id)
    while (current && !seen.has(current.id)) {
      seen.add(current.id)
      const item = elementsById.get(current.id)
      if (item) y += contentTop(item)
      if (!current.placement) break
      const point = gesture?.id === current.id ? gesture.position : current.placement.coordinates
      x += point.x
      y += point.y
      current = data.shelves.find((candidate) => candidate.id === current?.placement?.shelfId)
    }
    return { x, y }
  }

  function parentShelfId(item: Element) {
    const group = groupsById.get(groupForCard.get(item.id) ?? -1)
    return group?.placement.shelfId ?? item.placement.shelfId
  }

  function isDescendantShelf(candidateId: number, ancestorId: number) {
    const seen = new Set<number>()
    let current = data.shelves.find((candidate) => candidate.id === candidateId)
    while (current && !seen.has(current.id)) {
      if (current.id === ancestorId) return true
      seen.add(current.id)
      current = data.shelves.find((candidate) => candidate.id === current?.placement?.shelfId)
    }
    return false
  }

  function startMove(event: PointerEvent<HTMLElement>, item: Element, position: Coordinates) {
    if (!event.isPrimary || event.button !== 0 || actions.busy) return
    event.preventDefault()
    event.stopPropagation()
    suppressClick.current = true
    canvasRef.current?.setPointerCapture(event.pointerId)
    setGesture({ mode: 'move', id: item.id, sourceGroupId: groupForCard.get(item.id), pointerId: event.pointerId, start: { x: event.clientX, y: event.clientY },
      originPosition: position,
      position, dimensions: item.placement.dimensions, startDimensions: item.placement.dimensions,
      pointer: { x: event.clientX, y: event.clientY }, moved: false })
  }

  function startResize(event: PointerEvent<HTMLElement>, item: Element, position: Coordinates, edge: string) {
    if (!event.isPrimary || event.button !== 0 || actions.busy) return
    event.preventDefault()
    event.stopPropagation()
    suppressClick.current = true
    canvasRef.current?.setPointerCapture(event.pointerId)
    const dimensions = displaySize(item)
    setGesture({ mode: 'resize', id: item.id, pointerId: event.pointerId, edge, start: { x: event.clientX, y: event.clientY },
      originPosition: position,
      position, dimensions, startDimensions: dimensions,
      pointer: { x: event.clientX, y: event.clientY }, moved: false })
  }

  function moved(event: PointerEvent<HTMLElement>) {
    if (!gesture || gesture.pointerId !== event.pointerId) return
    const dx = (event.clientX - gesture.start.x) / scale
    const dy = (event.clientY - gesture.start.y) / scale
    const edge = gesture.edge ?? ''
    const next = { ...gesture, pointer: { x: event.clientX, y: event.clientY }, moved: gesture.moved || Math.hypot(dx, dy) * scale >= 4 }
    if (gesture.mode === 'move') {
      next.position = {
        x: gesture.originPosition.x + dx,
        y: gesture.originPosition.y + dy,
      }
    } else {
      const left = edge.includes('w')
      const right = edge.includes('e')
      const top = edge.includes('n')
      const bottom = edge.includes('s')
      const item = elementsById.get(gesture.id)
      const bounds = data.shelves.find((candidate) => candidate.id === item?.placement.shelfId)?.placement?.dimensions
      const childExtent = shelfChildren(gesture.id).reduce((extent, child) => ({
        width: Math.max(extent.width, child.placement.coordinates.x + child.placement.dimensions.width),
        height: Math.max(extent.height, contentTop(item!) + child.placement.coordinates.y + child.placement.dimensions.height),
      }), { width: 80, height: 80 })
      const maxWidth = left ? gesture.originPosition.x + gesture.startDimensions.width : (bounds?.width ?? Infinity) - gesture.originPosition.x
      const innerHeight = (bounds?.height ?? Infinity) - shelfInset(item?.placement.shelfId ?? -1)
      const maxHeight = top ? gesture.originPosition.y + gesture.startDimensions.height : innerHeight - gesture.originPosition.y
      const width = Math.max(childExtent.width, Math.min(maxWidth, gesture.startDimensions.width + (right ? dx : left ? -dx : 0)))
      const height = Math.max(childExtent.height, Math.min(maxHeight, gesture.startDimensions.height + (bottom ? dy : top ? -dy : 0)))
      next.dimensions = { width, height }
      next.position = { x: left ? gesture.originPosition.x + gesture.startDimensions.width - width : gesture.originPosition.x,
        y: top ? gesture.originPosition.y + gesture.startDimensions.height - height : gesture.originPosition.y }
    }
    setGesture(next)
    if (next.moved) suppressClick.current = true
  }

  async function commitGesture(event: PointerEvent<HTMLElement>) {
    if (!gesture || gesture.pointerId !== event.pointerId) return
    const active = gesture
    setGesture(undefined)
    const item = elementsById.get(active.id)
    if (!item) return
    if (!active.moved) {
      if (active.mode === 'move') inspect(item.id)
      return
    }
    if (active.mode === 'resize') {
      if (active.dimensions.width !== active.startDimensions.width || active.dimensions.height !== active.startDimensions.height
        || active.position.x !== active.originPosition.x || active.position.y !== active.originPosition.y) {
        await actions.run(async () => { await api.save(collectionId, item.kind,
          { dimensions: active.dimensions, ...(active.position.x !== active.originPosition.x || active.position.y !== active.originPosition.y ? { coordinates: active.position } : {}) }, item.id) })
      }
      return
    }

    const hit = document.elementFromPoint(event.clientX, event.clientY)
    if (!hit || !canvasRef.current?.contains(hit)) return
    const targetGroupNode = hit?.closest<HTMLElement>('[data-drop-group]')
    const targetGroupId = Number(targetGroupNode?.dataset.dropGroup)
    const sourceGroupId = active.sourceGroupId
    const sourceGroup = sourceGroupId == null ? undefined : groupsById.get(sourceGroupId)
    const sourceOrigin = shelfOrigin(parentShelfId(item))
    const worldPosition = offsetPoint(active.position, sourceGroup
      ? offsetPoint(sourceGroup.placement.coordinates, sourceOrigin) : sourceOrigin)
    const group = data.elements.find((candidate) => candidate.id === targetGroupId && candidate.kind === 'groups')

    if (item.kind === 'cards' && group && group.id !== item.id) {
      const targetCards = data.groupCards.find(({ groupId }) => groupId === group.id)?.cardIds ?? []
      const overCard = hit?.closest<HTMLElement>('[data-card-id]')
      const overCardId = Number(overCard?.dataset.cardId)
      const position = overCardId && targetCards.includes(overCardId) ? targetCards.indexOf(overCardId) : targetCards.length
      if (sourceGroupId === group.id) {
        const currentIndex = targetCards.indexOf(item.id)
        if (overCardId && currentIndex !== position && currentIndex >= 0) {
          await actions.run(async () => { await api.groupCard(collectionId, group.id, 'PUT', item.id, position) })
        }
        return
      }
      const destination = data.shelves.find((candidate) => candidate.id === group.placement.shelfId)
      if (destination) await actions.run(() => moveItem(item, destination, group.placement.coordinates, group.id, position))
      return
    }

    const target = shelfAt(hit)
    if (target) await actions.run(() => moveItem(item, target, localPoint(worldPosition, shelfOrigin(target.id))))
  }

  function onCanvasPointerDown(event: PointerEvent<HTMLDivElement>) {
    suppressClick.current = false
    if (event.button !== 2 || !event.isPrimary) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    pan.current = { pointerId: event.pointerId, start: { x: event.clientX, y: event.clientY },
      scroll: { x: event.currentTarget.scrollLeft, y: event.currentTarget.scrollTop }, node: event.currentTarget }
  }

  function onCanvasPointerMove(event: PointerEvent<HTMLDivElement>) {
    pointer.current = { x: event.clientX, y: event.clientY }
    moved(event)
    const active = pan.current
    if (!active || active.pointerId !== event.pointerId) return
    active.node.scrollLeft = active.scroll.x - (event.clientX - active.start.x)
    active.node.scrollTop = active.scroll.y - (event.clientY - active.start.y)
  }

  const linkChange = (noteId: number, elementId: number, linked: boolean) => {
    setNoteLinks((current) => {
      const ids = current[noteId] ?? noteLinks[noteId] ?? []
      const next = linked ? [...new Set([...ids, elementId])] : ids.filter((id) => id !== elementId)
      const result = { ...current }
      result[noteId] = next
      return result
    })
  }

  const positions = new Map<number, BoardPosition>()
  const containers = new Map<number, number>()
  function visibleOnBoard(item: Element) {
    if (item.kind !== 'notes') return true
    const linkedIds = noteLinks[item.id] ?? []
    return linkedIds.length === 0 || linkedIds.includes(selected?.id ?? -1) || selected?.id === item.id
  }
  function collectPositions(items: Element[], origin: Coordinates, containerId?: number) {
    for (const item of items) {
      if (!visibleOnBoard(item) || positions.has(item.id)) continue
      const active = gesture?.id === item.id && gesture.moved ? gesture : undefined
      const point = offsetPoint(active?.position ?? item.placement.coordinates, origin)
      const layout = groupContent.get(item.id)
      const dimensions = displaySize(item)
      positions.set(item.id, { ...point, width: dimensions.width, height: dimensions.height })
      if (containerId != null) containers.set(item.id, containerId)
      if (item.kind === 'shelves') collectPositions(shelfChildren(item.id),
        offsetPoint(point, { x: 0, y: contentTop(item) }), item.id)
      for (const card of layout?.visible ?? []) {
        const offset = gesture?.id === card.id && gesture.moved ? gesture.position : layout!.positions.get(card.id)!
        positions.set(card.id, { ...offsetPoint(offset, point), ...layout!.dimensions.get(card.id)! })
        containers.set(card.id, item.id)
      }
    }
  }
  collectPositions(children, { x: 0, y: 0 })
  const linesByContainer = new Map<number | null, ConnectionLine[]>()
  function addConnection(containerId: number | null, line: ConnectionLine) {
    const lines = linesByContainer.get(containerId)
    if (lines) lines.push(line)
    else linesByContainer.set(containerId, [line])
  }

  for (const [noteIdText, elementIds] of Object.entries(noteLinks)) {
    const noteId = Number(noteIdText)
    if (!elementIds.includes(selected?.id ?? -1)) continue
    const note = positions.get(noteId)
    if (!note) continue
    for (const elementId of elementIds) {
      const element = positions.get(elementId)
      if (!element) continue
      const line = { noteId, elementId, path: connectionPath(note, element) }
      addConnection(null, line)
      // Each containing shelf or group shows only its own portion of the line.
      for (let id = containers.get(elementId); id != null; id = containers.get(id)) {
        addConnection(id, line)
      }
    }
  }

  function renderConnections(containerId: number | null = null) {
    const lines = linesByContainer.get(containerId)
    if (!lines?.length) return null
    const point = containerId == null ? undefined : positions.get(containerId)
    const container = containerId == null ? undefined : elementsById.get(containerId)
    const origin = point && container?.kind === 'shelves'
      ? offsetPoint(point, { x: 0, y: contentTop(container) }) : point
    return <svg className={`connection-layer${container?.kind === 'shelves' ? ' shelf-connection-layer' : ''}`} aria-hidden="true" width="100%" height="100%">
      <g transform={origin && `translate(${-origin.x} ${-origin.y})`}>
        {lines.map((line) => <path key={`${line.noteId}-${line.elementId}`} d={line.path} />)}
      </g>
    </svg>
  }

  function renderElement(item: Element, position: Coordinates, dimensions: Dimensions, nested = false) {
    const noteText = item.kind === 'notes'
    const body = item.description
    const isGroup = item.kind === 'groups'
    const layout = isGroup ? groupContent.get(item.id) : undefined
    const active = gesture?.id === item.id && gesture.moved ? gesture : undefined
    const elementPosition = active?.position ?? position
    const elementDimensions = nested ? dimensions : displaySize(item)
    const selectedItem = selected?.id === item.id
    const measure = contentMeasures.get(item.id)
    const photos = elementPhotos.get(item.id)
    const cardFrameHeight = Math.max(40, elementDimensions.height - GROUP_HEADER - (photos ? PHOTO_SPACE : 0) - 16)
    const frameHeight = measure && (item.kind !== 'cards' || selectedItem)
      ? measure.frameHeight
      : measure ? Math.min(measure.frameHeight, cardFrameHeight) : undefined
    return <article key={item.id} className={`element ${item.kind}${nested ? ' group-card' : ''}${selected?.id === item.id ? ' selected' : ''}${active ? ' is-dragging' : ''}${cutId === item.id ? ' cut' : ''}`}
      data-element-id={item.id}
      data-card-id={nested && item.kind === 'cards' ? item.id : undefined}
      data-drop-group={isGroup ? item.id : undefined}
      data-drop-shelf={item.kind === 'shelves' ? item.id : undefined}
      style={{ left: elementPosition.x, top: elementPosition.y, width: elementDimensions.width, height: elementDimensions.height }}>
      <header className="element-top" onPointerDown={(event) => startMove(event, item, position)}>
        <span className="element-title">{noteText ? labels.notes : item.name}</span>
        {selectedItem && !noteText && <button className="fullscreen-toggle" type="button"
          aria-label={`Открыть на весь экран: ${item.name}`} title="На весь экран"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => setViewerHistory([item.id])}><Square /></button>}
      </header>
      {photos && <ElementPhotos collectionId={collectionId} photos={photos} name={item.name} select={() => inspect(item.id)} />}
      {body && (!nested || selectedItem || !photos?.length) && <button className={`element-content ${item.kind === 'cards' ? 'card-description' : 'natural-description'}${isGroup && layout?.cards.length ? ' group-description' : ''}${item.kind === 'shelves' ? ' shelf-description' : ''}`}
        style={frameHeight == null ? undefined : { height: frameHeight }} aria-label={item.name} onClick={() => inspect(item.id)}>
        <span className="element-description">{body}</span>
        {item.kind === 'cards' && !selectedItem && measure?.clipped && <span className="description-ellipsis" aria-hidden="true">•••</span>}
      </button>}
      {item.kind === 'shelves' && <div className="shelf-content" style={{ ['--shelf-content-top' as string]: `${contentTop(item)}px` }}>
        {renderConnections(item.id)}
        <div className="shelf-items">
          {shelfChildren(item.id).filter(visibleOnBoard).map((child) =>
            renderElement(child, child.placement.coordinates, child.placement.dimensions))}
        </div>
      </div>}
      {isGroup && layout && <div className="group-content">
        {renderConnections(item.id)}
        {layout.cards.map((card, index) => {
          const cardPoint = layout.positions.get(card.id)!
          return <div key={card.id} inert={index >= layout.visible.length}>
            {renderElement(card, cardPoint, layout.dimensions.get(card.id) ?? GROUP_CARD_SIZE, true)}
          </div>
        })}
      </div>}
      {selected?.id === item.id && !nested && HANDLE_EDGES.map((edge) => <span key={edge} className={`resize-target ${edge}`}
        title="Изменить размер" onPointerDown={(event) => startResize(event, item, position, edge)}>
        <button className="resize-handle" type="button" aria-label={`Изменить размер ${item.name}`} />
      </span>)}
    </article>
  }

  const editorShelfId = inspector?.view === 'create' ? inspector.shelfId : selected ? parentShelfId(selected) : shelf?.id
  const editorShelf = data.shelves.find((candidate) => candidate.id === editorShelfId) ?? shelf
  const canvasSize = Array.from(positions.values()).reduce((size, rect) => ({
    width: Math.max(size.width, rect.x + rect.width + 32),
    height: Math.max(size.height, rect.y + rect.height + 32),
  }), { width: 0, height: 0 })
  const activeItem = gesture ? elementsById.get(gesture.id) : undefined
  const gestureCoordinates = gesture && activeItem && positions.get(activeItem.id)
    ? localPoint(positions.get(activeItem.id)!, shelfOrigin(parentShelfId(activeItem))) : undefined

  function changeZoom(delta: number) {
    if (gesture || pan.current) return
    setZoom((value) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value + delta)))
  }

  async function paste(entry: Clipboard, target: NamedElement, point: Coordinates) {
    if (entry.cut) {
      const item = elementsById.get(entry.item.id)
      if (!item) throw new Error('Вырезанный элемент больше не существует')
      await moveItem(item, target, point)
      clipboard.current = undefined
      setCutId(undefined)
      inspect(item.id)
      return
    }

    const created = new Map<number, { id: number; kind: Kind }>()
    const attachedLinks: { noteId: number; targetId: number }[] = []
    const grouped = new Set(entry.groups.flatMap((group) => group.cardIds))
    async function copy(item: Element, shelf: NamedElement, point: Coordinates): Promise<number> {
      const dimensions = item.placement.dimensions
      const shelfDescription = 'description' in shelf
        && (typeof shelf.description === 'string' || shelf.description === null) ? shelf.description : undefined
      const coordinates = fitOnShelf(shelf, point, dimensions, shelfInset(shelf.id, shelfDescription))
      const { id } = await api.save(collectionId, item.kind, {
        ...(item.kind === 'notes' ? {} : { name: item.name }),
        ...(item.description == null ? {} : { description: item.description }),
        shelfId: shelf.id, coordinates, dimensions,
      })
      created.set(item.id, { id, kind: item.kind })
      if (item.kind === 'shelves') {
        const nextShelf = { id, name: item.name, description: item.description, placement: { ...item.placement, dimensions } }
        for (const child of entry.elements) {
          if (child.placement.shelfId === item.id && !grouped.has(child.id)) {
            await copy(child, nextShelf, child.placement.coordinates)
          }
        }
      }
      const members = entry.groups.find((group) => group.groupId === item.id)?.cardIds ?? []
      for (const [position, cardId] of members.entries()) {
        const card = entry.elements.find((candidate) => candidate.id === cardId)
        if (!card) continue
        const cardIdCopy = await copy(card, shelf, coordinates)
        await api.groupCard(collectionId, id, 'POST', cardIdCopy, position)
      }
      return id
    }

    try {
      const id = await copy(entry.item, target, point)
      const copiedLinks: Record<number, number[]> = {}
      for (const [oldId, element] of created) {
        if (element.kind !== 'notes') continue
        const targets = (entry.links[oldId] ?? []).flatMap((id) => {
          const target = created.get(id)?.id ?? (elementsById.has(id) ? id : undefined)
          return target == null ? [] : [target]
        })
        for (const target of targets) {
          await api.noteElement(collectionId, element.id, 'POST', target)
          attachedLinks.push({ noteId: element.id, targetId: target })
        }
        copiedLinks[element.id] = targets
      }
      setNoteLinks((current) => ({ ...current, ...copiedLinks }))
      inspect(id)
    } catch (error) {
      for (const { noteId, targetId } of attachedLinks) {
        try {
          await api.noteElement(collectionId, noteId, 'DELETE', targetId)
        } catch {
          actions.refresh()
        }
      }
      for (const element of Array.from(created.values()).reverse()) {
        try {
          await api.delete(collectionId, element.kind, element.id)
        } catch {
          // Reload the board if a completed request could not be reversed.
          actions.refresh()
        }
      }
      throw error
    }
  }

  function hasContents(item: Element) {
    if (item.kind === 'groups') return data.groupCards.some((group) => group.groupId === item.id && group.cardIds.length > 0)
    if (item.kind === 'shelves') return data.elements.some((child) => child.placement.shelfId === item.id)
    return false
  }

  function confirmDelete(item: Element) {
    if (!hasContents(item)) return true
    return window.confirm(`Вы уверены что хотите удалить ${item.name}? Всё содержимое также будет удалено! `)
  }

  function requestDelete(item: Element) {
    if (!confirmDelete(item)) return
    setInspector(undefined)
    deleteItem(item)
  }

  function deleteItem(item: Element) {
    const removed = new Set<number>()
    function collect(item: Element) {
      if (removed.has(item.id)) return
      removed.add(item.id)
      for (const child of data.elements) {
        if (child.placement.shelfId === item.id || groupForCard.get(child.id) === item.id) collect(child)
      }
    }
    collect(item)
    void actions.run(async () => {
      const detached: { noteId: number; targetId: number }[] = []
      try {
        for (const [key, targets] of Object.entries(noteLinks)) {
          const noteId = Number(key)
          if (removed.has(noteId)) continue
          for (const targetId of targets.filter((id) => removed.has(id))) {
            await api.noteElement(collectionId, noteId, 'DELETE', targetId)
            detached.push({ noteId, targetId })
          }
        }
        await api.delete(collectionId, item.kind, item.id)
        setNoteLinks((current) => Object.fromEntries(Object.entries(current)
          .filter(([key]) => !removed.has(Number(key)))
          .map(([key, ids]) => [key, ids.filter((id) => !removed.has(id))])))
        if (cutId != null && removed.has(cutId)) {
          clipboard.current = undefined
          setCutId(undefined)
        }
        close()
      } catch (error) {
        for (const { noteId, targetId } of detached) {
          try {
            await api.noteElement(collectionId, noteId, 'POST', targetId)
          } catch {
            linkChange(noteId, targetId, false)
            actions.refresh()
          }
        }
        throw error
      }
    })
  }

  keyboardHandler.current = (event) => {
    if (viewerItem || !shortcutsEnabled || event.defaultPrevented || event.repeat || event.isComposing) return
    if ((event.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable], dialog')) return
    if (actions.busy || gesture) return
    const modifier = event.ctrlKey || event.metaKey
    if (event.code === 'Delete' && !modifier && !event.altKey && selected) {
      event.preventDefault()
      requestDelete(selected)
      return
    }
    if (!modifier && !event.altKey && (event.key === '=' || event.key === '-' || event.key === '−')) {
      event.preventDefault()
      changeZoom(event.key === '=' ? ZOOM_STEP : -ZOOM_STEP)
      return
    }
    if (!modifier || event.altKey || event.shiftKey) return
    if ((event.code === 'KeyC' || event.code === 'KeyX') && selected) {
      if (window.getSelection()?.toString()) return
      event.preventDefault()
      const cut = event.code === 'KeyX'
      clipboard.current = { item: selected, cut, elements: data.elements, groups: data.groupCards, links: noteLinks }
      setCutId(cut ? selected.id : undefined)
    }
    const entry = clipboard.current
    if (event.code !== 'KeyV' || !entry || !root) return
    event.preventDefault()
    const cursor = pointer.current
    const hit = cursor ? document.elementFromPoint(cursor.x, cursor.y) : null
    const onBoard = hit && canvasRef.current?.contains(hit)
    const selectedShelf = selected?.kind === 'shelves' ? data.shelves.find((shelf) => shelf.id === selected.id) : undefined
    const target = onBoard ? shelfAt(hit) ?? root : selectedShelf ?? root
    const origin = canvasRef.current?.querySelector('.canvas')?.getBoundingClientRect()
    const point = onBoard && cursor && origin
      ? localPoint({ x: (cursor.x - origin.left) / scale, y: (cursor.y - origin.top) / scale }, shelfOrigin(target.id))
      : { x: 16, y: 16 }
    void actions.run(() => paste(entry, target, point))
  }

  return <section className="workspace">
    <ErrorMessage message={actions.error || result.error || photoDetails.error || photoDetails.data?.error || ''} />
    {result.error && <button className="retry" onClick={actions.refresh}>Повторить загрузку</button>}
    <div className={managementOpen ? 'workspace-grid with-panel' : 'workspace-grid'}>
      <div className="board">
        {root ? <>
          <div ref={canvasRef} className="canvas-scroll" aria-label="Полотно коллекции" onPointerDown={onCanvasPointerDown}
            onPointerMove={onCanvasPointerMove} onPointerUp={(event) => {
              if (pan.current?.pointerId === event.pointerId) pan.current = undefined
              else void commitGesture(event)
            }}
            onLostPointerCapture={(event) => {
              if (pan.current?.pointerId === event.pointerId) pan.current = undefined
              setGesture((current) => current?.pointerId === event.pointerId ? undefined : current)
            }}
            onContextMenu={(event) => event.preventDefault()}
            onClick={(event) => {
              if (suppressClick.current) { suppressClick.current = false; return }
              if ((event.target as HTMLElement).closest('.element')) return
              close()
              if (!waterEffects || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
              const board = event.currentTarget
              const bounds = board.getBoundingClientRect()
              const x = event.clientX - bounds.left - board.clientLeft + board.scrollLeft
              const y = event.clientY - bounds.top - board.clientTop + board.scrollTop
              setRipple((previous) => ({ x, y, id: (previous?.id ?? 0) + 1 }))
            }}>
            <div className="canvas-stage" style={{ width: canvasSize.width * scale, height: canvasSize.height * scale }}>
              <div className="canvas root-canvas" style={{
                width: canvasSize.width, height: canvasSize.height,
                minWidth: `${100 / scale}%`, minHeight: `${100 / scale}%`,
                transform: `scale(${scale})`,
                ['--resize-hit-slop' as string]: `${8 / scale}px`,
              }}>
                {children.length === 0 && <p className="canvas-empty">Добавьте элемент через меню справа</p>}
                {renderConnections()}
                {children.filter(visibleOnBoard).map((item) =>
                  renderElement(item, item.placement.coordinates, item.placement.dimensions))}
              </div>
              {waterEffects && ripple && <span key={ripple.id} className="aero-ripple" aria-hidden="true"
                style={{ left: ripple.x, top: ripple.y }}
                onAnimationEnd={() => setRipple((current) => current === ripple ? undefined : current)} />}
            </div>
            {gesture?.moved && gestureCoordinates && <output className="coordinate-readout"
              style={{ left: gesture.pointer.x + 16, top: gesture.pointer.y + 16 }}>
              {Math.round(gestureCoordinates.x)} × {Math.round(gestureCoordinates.y)}
            </output>}
          </div>
          <footer className="board-foot">
            <span>{data.elements.length} эл.</span>
            <div className="board-zoom" role="group" aria-label="Масштаб полотна">
              <button type="button" disabled={zoom === MIN_ZOOM} onClick={() => changeZoom(-ZOOM_STEP)} aria-label="Уменьшить масштаб">−</button>
              <output aria-live="polite">{zoom}%</output>
              <button type="button" disabled={zoom === MAX_ZOOM} onClick={() => changeZoom(ZOOM_STEP)} aria-label="Увеличить масштаб">+</button>
            </div>
          </footer>
        </> : <p className="box" role="alert">API не вернул корневую полку коллекции.</p>}
      </div>
      {managementOpen && <aside className="side-panel collection-panel" id="collection-panel" aria-label="Управление коллекцией">
        <div className="panel-head">
          <h2>Управление коллекцией</h2>
          <button className="icon-button" aria-label="Закрыть управление коллекцией" onClick={() => setManagementOpen(false)}><X /></button>
        </div>
        {inspector?.view === 'photos' && <Panel title="Фотографии" close={close}>
          <PhotoLibrary collectionId={collectionId} {...actions} />
        </Panel>}
        {editorShelf && inspector?.view === 'create' && <ElementEditor key={`new-${inspector.kind}-${editorShelf.id}`}
          collectionId={collectionId} kind={inspector.kind} shelf={editorShelf} elements={data.elements}
          actions={actions} close={close} onNoteLinkChange={linkChange} />}
        {editorShelf && selected && <ElementEditor key={selected.id} collectionId={collectionId} kind={selected.kind} element={selected}
          shelf={editorShelf} elements={data.elements} actions={actions} close={close} photoLibrary={photoLibrary}
          photoLibraryReady={Boolean(photoDetails.data && !photoDetails.data.error && !photoDetails.loading && !photoDetails.error)}
          onDelete={() => requestDelete(selected)} onNoteLinkChange={linkChange}
          noteLinkedIds={selected.kind === 'notes' ? noteLinks[selected.id] ?? [] : []} />}
        {selected?.kind === 'shelves' && <details className="menu-section">
          <summary className="menu-row"><ChevronDown />Добавить на полку</summary>
          <div className="menu-list">
            {kinds.map((kind) => <button className="menu-row" key={kind}
              onClick={() => setInspector({ view: 'create', kind, shelfId: selected.id })}><Plus />{createLabels[kind]}</button>)}
          </div>
        </details>}
        {(!inspector || (inspector.view === 'element' && !selected)) && <div className="stack">
          <button className="menu-row" onClick={() => setInspector({ view: 'photos' })}><Images />Фотографии</button>
          {root && <details className="menu-section">
            <summary className="menu-row"><ChevronDown />Элементы</summary>
            <div className="menu-list">
              {kinds.map((kind) => <button className="menu-row" key={kind}
                onClick={() => setInspector({ view: 'create', kind, shelfId: root.id })}><Plus />{createLabels[kind]}</button>)}
            </div>
          </details>}
          {data.elements.length > 0 && <nav className="menu-section stack" aria-label="Элементы коллекции">
            <h3>Элементы коллекции</h3>
            <ul className="menu-list">
              {data.elements.map((item) => <li key={item.id} className="collection-row">
                <button className="menu-row collection-name" onClick={() => inspect(item.id)}>{item.name}</button>
              </li>)}
            </ul>
          </nav>}
        </div>}
      </aside>}
    </div>
    {viewerItem && <FullscreenViewer collectionId={collectionId} item={viewerItem} group={viewerGroup} shelf={viewerShelf}
      photos={elementPhotos} notes={viewerNotes} members={groupMembers} children={shelfChildren}
      open={(id) => setViewerHistory((history) => [...history, id])}
      back={viewerHistory.length > 1 ? () => setViewerHistory((history) => history.slice(0, -1)) : undefined}
      close={() => setViewerHistory([])} />}
  </section>
}

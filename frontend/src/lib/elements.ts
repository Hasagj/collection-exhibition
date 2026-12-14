import type { Dimensions, Element, Kind, NamedElement, Note } from '../types/api'

export const kinds: Kind[] = ['cards', 'groups', 'shelves', 'notes']
export const labels: Record<Kind, string> = {
  cards: 'Карточка',
  groups: 'Группа',
  shelves: 'Полка',
  notes: 'Заметка',
}

export function placed(items: (NamedElement | Note)[], kind: Kind): Element[] {
  return items.flatMap((item) => item.placement ? [{
    id: item.id,
    name: 'name' in item ? item.name : labels[kind],
    description: 'description' in item ? item.description : null,
    placement: item.placement,
    kind,
  }] : [])
}

export function shelfSize(shelf: NamedElement, children: Element[]): Dimensions {
  if (shelf.placement) return shelf.placement.dimensions
  return children.reduce((size, { placement }) => ({
    width: Math.max(size.width, placement.coordinates.x + placement.dimensions.width + 32),
    height: Math.max(size.height, placement.coordinates.y + placement.dimensions.height + 32),
  }), { width: 0, height: 0 })
}

export function shelfTrail(shelf: NamedElement, shelves: NamedElement[]): NamedElement[] {
  const trail: NamedElement[] = []
  const visited = new Set<number>()
  let cursor: NamedElement | undefined = shelf
  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id)
    trail.unshift(cursor)
    const parentId: number | undefined = cursor.placement?.shelfId
    cursor = shelves.find((candidate) => candidate.id === parentId)
  }
  return trail
}


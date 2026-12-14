export type Collection = { id: number; name: string }
export type CollectionDetail = Collection & { description: string | null }
export type Coordinates = { x: number; y: number }
export type Dimensions = { width: number; height: number }

export type Placement = {
  id: number
  shelfId: number
  elementId: number
  coordinates: Coordinates
  dimensions: Dimensions
}

export type Kind = 'cards' | 'groups' | 'shelves' | 'notes'
export type NamedElement = { id: number; name: string; placement: Placement | null }
export type Note = { id: number; description: string | null; placement: Placement | null; elementIds?: number[] }
export type Photo = { id: number; path: string }
export type PhotoDetail = Photo & { cardId: number | null; groupId: number | null }
export type ShelfDetail = NamedElement & { description: string | null; innerPlacements: Placement[] }

type Details = { description: string | null; collectionId: number }

export type ElementDetails = {
  cards: NamedElement & Details & { photos: Photo[] }
  groups: NamedElement & Details & { cards: NamedElement[] }
  shelves: ShelfDetail
  notes: Note & Details
}

export type Element = {
  id: number
  name: string
  description: string | null
  kind: Kind
  placement: Placement
}

export type ElementInput = {
  name?: string
  description?: string
  shelfId?: number
  coordinates?: Coordinates
  dimensions?: Dimensions
}

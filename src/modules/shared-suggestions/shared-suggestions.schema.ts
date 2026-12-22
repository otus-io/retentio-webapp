/** What accepting a suggestion does: add a recording, replace one, or correct the text. */
export type SharedSuggestionKind = 'add' | 'replace' | 'correct'

/** Counts by status for a deck's suggestions */
export interface SharedSuggestionSummary {
  open: number
  accepted: number
  dismissed: number
  withdrawn: number
}

/** One side of a suggestion: whether a recording exists, and the text for a correction */
export interface SharedPreviewSide {
  audio: boolean
  text?: string
}

/** One suggestion as the deck owner sees it */
export interface SharedPreviewItem {
  fact_id: string
  label: string
  aspect: 'audio' | 'text'
  kind: SharedSuggestionKind
  status: string
  /** The card's current text in this column */
  preview: string
  signer: string
  source_deck: string
  source_deck_name: string
  before: SharedPreviewSide
  after: SharedPreviewSide
  /** For a correction: the card's other columns, whose sign-offs accepting removes */
  translation?: string[]
}

/** One page of suggestions */
export interface SharedPreview {
  summary: SharedSuggestionSummary
  items: SharedPreviewItem[]
  next_cursor?: string
}

/** Names one entry in an accept response */
export interface SharedEntryRef {
  fact_id: string
  label: string
  aspect: string
  error?: string
}

/** How an accept request sorted its entries */
export interface SharedAcceptResult {
  accepted: SharedEntryRef[]
  refreshed: SharedEntryRef[]
  withdrawn: SharedEntryRef[]
  failed: SharedEntryRef[]
}

/** Picks the entries an accept or dismiss covers */
export type SharedScopeDTO =
  | { scope: 'all' }
  | { scope: 'fact', fact_id: string }
  | { scope: 'entry', fact_id: string, label: string, aspect: string }

export interface SharedFields {
  suggestions: boolean
}

export type SharedFieldsResponseDTO = BaseApiResult<SharedFields>
export type SharedPreviewResponseDTO = BaseApiResult<SharedPreview>
export type SharedAcceptResponseDTO = BaseApiResult<SharedAcceptResult>
export type SharedDismissResponseDTO = BaseApiResult<{ dismissed: number }>

/** The deck's single suggestion item has this id */
export const sharedItemId = (deckId: string) => `shared-${deckId}`

/** Same-origin URL of one recording, played through the `/backend` bridge that adds the login */
export function sharedAudioUrl(deckId: string, item: Pick<SharedPreviewItem, 'fact_id' | 'label'>, side: 'before' | 'after', rev?: string) {
  const qs = new URLSearchParams({ fact_id: item.fact_id, label: item.label, aspect: 'audio', side })
  // A reload can swap a recording behind the same entry, so each load gets its own url.
  if (rev) qs.set('rev', rev)
  return `/backend/api/decks/${deckId}/contributions/${sharedItemId(deckId)}/shared-suggestions/audio?${qs}`
}

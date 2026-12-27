import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createDeckService: vi.fn(),
  deleteDeckService: vi.fn(),
  getAllDecksService: vi.fn(),
  updateDeckService: vi.fn(),
  updateImportedDeckService: vi.fn(),
}))
vi.mock('@/modules/decks/decks.service', () => service)
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))

import { getNewDayDecksAction, updateDeckAction } from '@/modules/decks/decks.action'

function form(entries: [string, string][]) {
  const f = new FormData()
  for (const [k, v] of entries) f.append(k, v)
  return f
}

const base: [string, string][] = [['name', 'Spanish'], ['fields', 'Word'], ['fields', 'Meaning'], ['rate', '20']]

describe('getNewDayDecksAction', () => {
  const decks = [{ id: 'd1' }]
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-26T20:00:00Z') })
    service.getAllDecksService.mockReset().mockResolvedValue({ success: true, data: { decks } })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('loads decks only once the day has changed on the server', async () => {
    expect(await getNewDayDecksAction(0, '2026-12-26')).toBeNull()
    expect(service.getAllDecksService).not.toHaveBeenCalled()
    expect(await getNewDayDecksAction(480, '2026-12-26')).toEqual({ data: decks, utcOffset: 480, day: '2026-12-27' })
    expect(service.getAllDecksService).toHaveBeenLastCalledWith(480)
    service.getAllDecksService.mockResolvedValue({ success: true, data: {} })
    expect(await getNewDayDecksAction(0)).toEqual({ data: [], utcOffset: 0, day: '2026-12-26' })
  })

  it('returns nothing when decks cannot load, and tolerates a bad offset', async () => {
    service.getAllDecksService.mockResolvedValue({ success: false })
    expect(await getNewDayDecksAction(480, '2026-12-26')).toBeNull()
    expect(await getNewDayDecksAction(1e20, '2026-12-26')).toBeNull()
  })
})

describe('updateDeckAction field tags', () => {
  beforeEach(() => {
    service.updateDeckService.mockReset().mockResolvedValue({ success: true })
  })

  it('leaves unchanged tags out of the update', async () => {
    await updateDeckAction('d1', undefined, form([
      ...base, ['field_tags', 'ja'], ['field_tags', ''], ['saved_field_tags', 'ja'], ['saved_field_tags', ''],
    ]))
    const sent = service.updateDeckService.mock.calls[0][1]
    expect(sent.field_tags).toBeUndefined()
    expect(sent.saved_field_tags).toBeUndefined()
  })

  it('sends tags that changed', async () => {
    await updateDeckAction('d1', undefined, form([
      ...base, ['field_tags', 'ja'], ['field_tags', 'en'], ['saved_field_tags', 'ja'], ['saved_field_tags', ''],
    ]))
    expect(service.updateDeckService.mock.calls[0][1].field_tags).toEqual(['ja', 'en'])
  })

  it('hands the form its tags back when the update is refused', async () => {
    const invalid = await updateDeckAction('d1', undefined, form([
      ['name', 'Spanish'],
      ['fields', 'Word'],
      ['fields', 'word'],
      ['rate', '20'],
      ['field_tags', 'ja'],
      ['field_tags', ''],
      ['saved_field_tags', 'ja'],
      ['saved_field_tags', ''],
    ]))
    expect(invalid?.data?.field_tags).toEqual(['ja', ''])

    service.updateDeckService.mockResolvedValue({ success: false, message: 'boom' })
    const failed = await updateDeckAction('d1', undefined, form([
      ...base, ['field_tags', 'ja'], ['field_tags', ''], ['saved_field_tags', 'ja'], ['saved_field_tags', ''],
    ]))
    expect(failed?.data?.field_tags).toEqual(['ja', ''])
  })
})

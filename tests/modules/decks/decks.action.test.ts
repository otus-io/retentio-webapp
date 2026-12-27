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

import { shouldRefreshDecksAction, updateDeckAction } from '@/modules/decks/decks.action'

function form(entries: [string, string][]) {
  const f = new FormData()
  for (const [k, v] of entries) f.append(k, v)
  return f
}

const base: [string, string][] = [['name', 'Spanish'], ['fields', 'Word'], ['fields', 'Meaning'], ['rate', '20']]

describe('shouldRefreshDecksAction', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-26T20:00:00Z') })
    service.getAllDecksService.mockReset().mockResolvedValue({ success: true })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('refreshes only once the day has changed on the server', async () => {
    expect(await shouldRefreshDecksAction(0, '2026-12-26')).toBe(false)
    expect(service.getAllDecksService).not.toHaveBeenCalled()
    expect(await shouldRefreshDecksAction(480, '2026-12-26')).toBe(true)
    expect(await shouldRefreshDecksAction(0)).toBe(true)
  })

  it('does not refresh while decks cannot load, and tolerates a bad offset', async () => {
    service.getAllDecksService.mockResolvedValue({ success: false })
    expect(await shouldRefreshDecksAction(480, '2026-12-26')).toBe(false)
    expect(await shouldRefreshDecksAction(1e20, '2026-12-26')).toBe(false)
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

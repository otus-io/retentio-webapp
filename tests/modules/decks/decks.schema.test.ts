import { describe, expect, it } from 'vitest'
import { crateOrUpdateDeckSchema, dropUnchangedFieldTags } from '@/modules/decks/decks.schema'

const parse = (fields: string[]) => crateOrUpdateDeckSchema.safeParse({ name: 'Spanish', fields, rate: 20 })

describe('crateOrUpdateDeckSchema field names', () => {
  it('accepts distinct names', () => {
    expect(parse(['Front', 'Back', 'Notes']).success).toBe(true)
  })

  it('refuses a repeated name, ignoring case, width and surrounding spaces', () => {
    for (const fields of [['Front', 'front'], ['Front', ' Front '], ['Ａ', 'a'], ['A', 'B', 'b']]) {
      const result = parse(fields)
      expect(result.success).toBe(false)
      expect(result.error?.issues.map((issue) => issue.message)).toContain('Field names must be unique')
    }
  })
})

describe('crateOrUpdateDeckSchema field tags', () => {
  const withTags = (field_tags: unknown) =>
    crateOrUpdateDeckSchema.safeParse({ name: 'Spanish', fields: ['A', 'B'], rate: 20, field_tags })

  it('accepts one tag per field, or none', () => {
    expect(withTags(['ja', '']).success).toBe(true)
    expect(withTags(undefined).success).toBe(true)
  })

  it('refuses a tag list of a different length', () => {
    const result = withTags(['ja'])
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].path).toEqual(['field_tags'])
  })
})

describe('dropUnchangedFieldTags', () => {
  const run = (data: Record<string, unknown>) => {
    dropUnchangedFieldTags(data)
    return data
  }

  it('leaves tags out when they and the column count are as the form was opened', () => {
    expect(run({ field_tags: ['ja', ''], saved_field_tags: ['JA', ''] })).toEqual({})
    expect(run({ field_tags: ['', ''], saved_field_tags: ['', ''] })).toEqual({})
  })

  it('keeps tags that changed, with the saved copy consumed', () => {
    expect(run({ field_tags: ['ja', 'en'], saved_field_tags: ['ja', ''] })).toEqual({ field_tags: ['ja', 'en'] })
  })

  it('keeps tags when a column was added or removed', () => {
    expect(run({ field_tags: ['ja', '', ''], saved_field_tags: ['ja', ''] }).field_tags).toEqual(['ja', '', ''])
  })

  it('keeps tags that do not fit the columns, for the schema to refuse', () => {
    const tags = ['ja', '']
    expect(run({ fields: ['a', 'b', 'c'], field_tags: tags, saved_field_tags: tags }).field_tags).toEqual(tags)
    expect(run({ fields: ['a', 'b'], field_tags: tags, saved_field_tags: tags }).field_tags).toBeUndefined()
  })

  it('keeps tags when there is no saved copy to compare with', () => {
    expect(run({ field_tags: ['ja', ''] }).field_tags).toEqual(['ja', ''])
    expect(run({ field_tags: 'ja' }).field_tags).toBe('ja')
  })
})

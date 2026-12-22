import { describe, expect, it } from 'vitest'
import { crateOrUpdateDeckSchema } from '@/modules/decks/decks.schema'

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

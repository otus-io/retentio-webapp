import { describe, expect, it } from 'vitest'
import { GET, dynamic } from '@/app/.well-known/apple-app-site-association/route'

describe('apple-app-site-association', () => {
  it('lets the iOS app open shared deck and app verify-email pages, statically', async () => {
    expect(dynamic).toBe('force-static')
    const res = GET()
    expect(res.headers.get('content-type')).toContain('application/json')
    expect(await res.json()).toEqual({
      applinks: {
        details: [
          {
            appIDs: ['JZ9VLSV94T.com.example.retentio'],
            components: [{ '/': '/decks/shared/?*' }, { '/': '/app/verify-email' }],
          },
        ],
      },
    })
  })
})

import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }))
vi.mock('@/components/home/HomePage', () => ({ default: () => <main>home</main> }))

import Page, { generateMetadata } from '@/app/(default)/(public)/page'

describe('home page', () => {
  it('renders the landing content', () => {
    render(<Page />)
    expect(screen.getByRole('main').textContent).toBe('home')
  })

  it('uses the home title', async () => {
    expect(await generateMetadata()).toEqual({ title: 'nav.home' })
  })
})

import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

const locale = vi.hoisted(() => ({ current: 'en' }))

vi.mock('@heroui/react', async () => (await import('../../helpers/heroui')).herouiMock())
vi.mock('@/components/app/AppButton', () => ({
  default: ({ children, onPress, ...rest }: { children?: ReactNode, onPress?: () => void }) => (
    <button type="button" aria-pressed={(rest as { 'aria-pressed'?: boolean })['aria-pressed']} onClick={onPress}>
      {children}
    </button>
  ),
}))
vi.mock('@/components/app/AppInput', () => ({
  default: ({ value, onChange, ...rest }: { value: string, onChange: (v: string) => void }) => (
    <input
      aria-label={(rest as { 'aria-label'?: string })['aria-label']}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}))
vi.mock('next-intl', () => ({
  useLocale: () => locale.current,
  useTranslations: () => (key: string, values?: { tag?: string }) => (values?.tag ? `${key}:${values.tag}` : key),
}))

import { FIELD_TAG_LANGUAGES } from '@/components/decks/fieldTagLanguages'
import FieldTagPicker from '@/components/decks/FieldTagPicker'

const posted = () => (screen.getByTestId('field_tags') as HTMLInputElement).value
const search = (value: string) => {
  const input = screen.getByLabelText('tag-search', { selector: 'input' })
  fireEvent.change(input, { target: { value } })
}

describe('FieldTagPicker', () => {
  it('holds the 29 listed languages, Mandarin in both scripts', () => {
    expect(FIELD_TAG_LANGUAGES).toHaveLength(30)
    expect(new Set(FIELD_TAG_LANGUAGES.map(([code]) => code)).size).toBe(30)
  })

  it('posts the picked tag, and none after clearing it', () => {
    render(<FieldTagPicker />)
    expect(posted()).toBe('')
    fireEvent.click(screen.getByText('Japanese · 日本語'))
    expect(posted()).toBe('ja')
    fireEvent.click(screen.getByText('tag-none'))
    expect(posted()).toBe('')
  })

  it('lists the top languages and finds the rest by name, code or native name', () => {
    render(<FieldTagPicker />)
    expect(screen.queryByText('Korean · 한국어')).toBeNull()
    for (const query of ['korea', 'ko', '한국']) {
      search(query)
      expect(screen.getByText('Korean · 한국어')).toBeTruthy()
    }
    fireEvent.click(screen.getByText('Korean · 한국어'))
    expect(posted()).toBe('ko')
    // The search is cleared, and a pick outside the top ones stays listed.
    expect(screen.getByText('Korean · 한국어')).toBeTruthy()
  })

  it('takes an unlisted tag and refuses a bad one', () => {
    render(<FieldTagPicker />)
    search('ja_example')
    expect(screen.getByText('tag-invalid')).toBeTruthy()
    search(' Th ')
    fireEvent.click(screen.getByText('tag-use:th'))
    expect(posted()).toBe('th')
    expect(screen.getByRole('button', { name: 'th', pressed: true })).toBeTruthy()
  })

  it('does not offer a language name as a tag of its own', () => {
    render(<FieldTagPicker />)
    search('Korean')
    expect(screen.getByText('Korean · 한국어')).toBeTruthy()
    expect(screen.queryByText('tag-use:korean')).toBeNull()
  })

  it.each([['zh', '日语 · 日本語'], ['ja', '日本語']])('names languages for the %s app', (current, label) => {
    locale.current = current
    render(<FieldTagPicker />)
    expect(screen.getByText(label)).toBeTruthy()
    locale.current = 'en'
  })
})

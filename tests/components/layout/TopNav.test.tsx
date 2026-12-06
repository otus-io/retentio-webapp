import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import type { ComponentProps } from 'react'
import type MobileMenuButton from '@/components/layout/MobileMenuButton'
import type MobileNavMenu from '@/components/layout/MobileNavMenu'
import type { ProfileResponseDTO } from '@/modules/auth/auth.schema'

const navState = vi.hoisted(() => ({
  menu: [
    { title: '指南', href: '/guide', isActive: true },
    { title: '牌组', href: '/decks', isActive: false },
  ],
}))

vi.mock('@/hooks/useAppNavMenu', () => ({
  default: () => ({
    navMenu: navState.menu,
  }),
}))

vi.mock('@/components/layout/LocaleSwitcher', () => ({
  default: () => <button data-testid="locale-switcher">语言</button>,
}))

vi.mock('@/components/layout/ThemeButton', () => ({
  default: () => <button data-testid="theme-button">主题</button>,
}))

vi.mock('@/components/layout/MobileMenuButton', () => ({
  default: ({ open, onToggle }: ComponentProps<typeof MobileMenuButton>) => (
    <button data-testid="mobile-menu-button" data-open={open} onClick={onToggle}>
      菜单
    </button>
  ),
}))

vi.mock('@/components/layout/MobileNavMenu', () => ({
  default: ({ open, onClose }: ComponentProps<typeof MobileNavMenu>) =>
    open
      ? (
        <div data-testid="mobile-nav-menu">
          <button data-testid="mobile-nav-close" onClick={onClose}>
            关闭
          </button>
        </div>
      )
      : null,
}))

vi.mock('@/components/auth/UserButton', () => ({
  default: ({ user }: { user?: ProfileResponseDTO | null }) => (
    <button data-testid="user-button">{user ? user.data.username : '登录'}</button>
  ),
}))

vi.mock('@/components/app/AppLogo', () => ({
  default: () => <span data-testid="app-logo">Logo</span>,
}))

vi.mock('@/components/app/AppButtonLink', () => ({
  AppButtonLink: ({ children, href, variant, style, ...rest }: ComponentProps<'a'> & { variant?: string }) => (
    <a data-testid={`nav-link-${href}`} href={href} data-variant={variant} style={style} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock('@/components/guide/GuideSearchButton', () => ({
  default: () => <button data-testid="guide-search-button">搜索</button>,
}))

import TopNav from '@/components/layout/TopNav'

describe('TopNav', () => {
  beforeEach(() => {
    navState.menu = [
      { title: '指南', href: '/guide', isActive: true },
      { title: '牌组', href: '/decks', isActive: false },
    ]
  })

  it('渲染 AppLogo', () => {
    render(<TopNav />)
    expect(screen.getByTestId('app-logo')).toBeDefined()
  })

  it('渲染桌面端导航菜单链接', () => {
    render(<TopNav />)
    const guideLink = screen.getByTestId('nav-link-/guide')
    expect(guideLink).toBeDefined()
    expect(guideLink.getAttribute('data-variant')).toBe('primary')
    expect(guideLink.textContent).toBe('指南')
  })

  it('渲染 LocaleSwitcher、ThemeButton', () => {
    render(<TopNav />)
    expect(screen.getByTestId('locale-switcher')).toBeDefined()
    expect(screen.getByTestId('theme-button')).toBeDefined()
  })

  it('渲染 GuideSearchButton', () => {
    render(<TopNav />)
    expect(screen.getByTestId('guide-search-button')).toBeDefined()
  })

  it('未登录时渲染 UserButton 无用户名', () => {
    render(<TopNav />)
    expect(screen.getByTestId('user-button')).toBeDefined()
    expect(screen.getByText('登录')).toBeDefined()
  })

  it('默认状态下不显示 MobileNavMenu', () => {
    render(<TopNav />)
    expect(screen.queryByTestId('mobile-nav-menu')).toBeNull()
  })

  it('点击 MobileMenuButton 后显示 MobileNavMenu', () => {
    render(<TopNav />)
    const menuButton = screen.getByTestId('mobile-menu-button')
    expect(menuButton.getAttribute('data-open')).toBe('false')

    fireEvent.click(menuButton)
    expect(screen.getByTestId('mobile-nav-menu')).toBeDefined()
  })

  it('在 MobileNavMenu 中点击关闭后隐藏', () => {
    render(<TopNav />)
    fireEvent.click(screen.getByTestId('mobile-menu-button'))
    expect(screen.getByTestId('mobile-nav-menu')).toBeDefined()

    fireEvent.click(screen.getByTestId('mobile-nav-close'))
    expect(screen.queryByTestId('mobile-nav-menu')).toBeNull()
  })

  it('不再给指南加图标，并把我的卡组放在用户按钮前', () => {
    render(<TopNav />)
    const guideLink = screen.getByTestId('nav-link-/guide')
    expect(guideLink.querySelector('svg')).toBeNull()
    const decksLink = screen.getByTestId('nav-link-/decks')
    const userButton = screen.getByTestId('user-button')
    expect(decksLink.nextElementSibling).toBe(userButton)
    expect(guideLink.closest('ul')).not.toBeNull()
    expect(decksLink.closest('ul')).toBeNull()
  })

  it('把搜索放在主导航（指南）后面', () => {
    render(<TopNav />)
    const nav = screen.getByTestId('nav-link-/guide').closest('ul')!
    expect(nav.nextElementSibling).toBe(screen.getByTestId('guide-search-button'))
  })

  it('把语言和主题按钮放在左侧搜索后面', () => {
    render(<TopNav />)
    const search = screen.getByTestId('guide-search-button')
    expect(search.nextElementSibling).toBe(screen.getByTestId('locale-switcher'))
    expect(screen.getByTestId('locale-switcher').nextElementSibling).toBe(screen.getByTestId('theme-button'))
  })

  it('未登录时不渲染我的卡组', () => {
    navState.menu = [{ title: '指南', href: '/guide', isActive: false }]
    render(<TopNav />)
    expect(screen.queryByTestId('nav-link-/decks')).toBeNull()
  })

  it('按激活状态切换主导航和指南的按钮样式', () => {
    navState.menu = [
      { title: '指南', href: '/guide', isActive: false },
      { title: '牌组', href: '/decks', isActive: true },
    ]
    render(<TopNav />)
    expect(screen.getByTestId('nav-link-/decks').getAttribute('data-variant')).toBe('primary')
    expect(screen.getByTestId('nav-link-/guide').getAttribute('data-variant')).toBe('ghost')
  })
})

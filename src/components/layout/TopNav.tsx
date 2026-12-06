'use client'
import { useCallback, useState } from 'react'
import LocaleSwitcher from '@/components/layout/LocaleSwitcher'
import ThemeButton from '@/components/layout/ThemeButton'
import MobileMenuButton from '@/components/layout/MobileMenuButton'
import MobileNavMenu from '@/components/layout/MobileNavMenu'
import UserButton from '@/components/auth/UserButton'
import AppLogo from '@/components/app/AppLogo'
import useAppNavMenu from '@/hooks/useAppNavMenu'
import { AppButtonLink } from '@/components/app/AppButtonLink'
import GuideSearchButton from '@/components/guide/GuideSearchButton'
import { useUserContext } from '@/context/UserContext'



export default function TopNav() {
  const { user } = useUserContext()
  const { navMenu } = useAppNavMenu({ isLoggedIn: !!user })
  const [mobileOpen, setMobileOpen] = useState(false)
  const toggleMobile = useCallback(() => setMobileOpen((v) => !v), [])
  const closeMobile = useCallback(() => setMobileOpen(false), [])
  const myDecksItem = navMenu.find((item) => item.href === '/decks')
  const mainNav = navMenu.filter((item) => item.href !== '/decks')

  return (
    <>
      <header
        className="shadow z-40 dark:border-b bg-background dark:border-gray-700 h-16 sticky top-0"
      >
        <div className="max-w-content mx-auto flex items-center h-full px-3.5">
          <div className="flex-1 flex justify-start gap-4 items-center">
            <AppLogo />
            {/* One gap-2 rhythm for every nav item and icon, matching the right side. */}
            <div className="flex items-center gap-2">
              {/* Desktop nav menu */}
              {mainNav.length > 0 && (
                <ul className="hidden md:flex gap-2 items-center">
                  {mainNav.map((item) => (
                    <li key={item.href}>
                      <AppButtonLink
                        href={item.href}
                        style={{ '--radius': '0.1em' }}
                        variant={item.isActive ? 'primary' : 'ghost'}
                      >
                        {item.title}
                      </AppButtonLink>
                    </li>
                  ))}
                </ul>
              )}
              <GuideSearchButton />
              <LocaleSwitcher />
              <ThemeButton />
            </div>
          </div>
          <div className="flex-1 flex justify-end items-center gap-2">
            {myDecksItem && (
              <AppButtonLink
                href={myDecksItem.href}
                className="hidden md:inline-flex"
                style={{ '--radius': '0.1em' }}
                variant={myDecksItem.isActive ? 'primary' : 'ghost'}
              >
                {myDecksItem.title}
              </AppButtonLink>
            )}
            <UserButton user={user} />
            <MobileMenuButton open={mobileOpen} onToggle={toggleMobile} />
          </div>
        </div>
      </header>
      <MobileNavMenu open={mobileOpen} onClose={closeMobile} isLoggedIn={!!user} />
    </>
  )
}

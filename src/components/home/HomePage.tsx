'use client'

import { useRef, useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import {
  Users, Brain, Palette, Bot, ArrowRight, BookOpen, TrendingUp,
  Download, Pencil, Send, CircleCheck, RefreshCw, SquarePlus,
} from 'lucide-react'
import clsx from 'clsx'
import AppLink from '@/components/app/AppLink'
import { AppButtonLink } from '@/components/app/AppButtonLink'
import HeroIllustration from '@/components/home/HeroIllustration'
import { ANDROID_INSTALL_PATH, APP_STORE_URL } from '@/config'

function AppleIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
    </svg>
  )
}

function GooglePlayIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M3.609 1.814 13.792 12 3.61 22.186a1.985 1.985 0 0 1-.638-1.47V3.284c0-.565.24-1.083.637-1.47zm1.858-.75 11.286 6.447-3.944 3.944L3.61 2.922l1.857-1.858zm12.143 6.94 2.71 1.547c.85.486.85 1.702 0 2.188l-2.71 1.547-4.145-4.141 4.145-4.141zM4.61 21.078l8.096-8.096 3.944 3.944L5.467 23.373 4.61 21.078z" />
    </svg>
  )
}

function AnimatedSection({ children, className, delay = 0 }: {
  children: React.ReactNode
  className?: string
  delay?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '-80px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={clsx(
        'transition-all duration-700 ease-out',
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10',
        className,
      )}
    >
      {children}
    </div>
  )
}

const features = [
  { icon: Users, key: 'community' },
  { icon: Brain, key: 'algorithm' },
  { icon: Palette, key: 'ui' },
  { icon: Bot, key: 'ai' },
] as const

/** How a shared deck improves, step by step */
const flow = [
  { icon: Download, key: 'import' },
  { icon: Pencil, key: 'correct' },
  { icon: Send, key: 'propose' },
  { icon: CircleCheck, key: 'merge' },
  { icon: RefreshCw, key: 'sync' },
] as const

/** The two ways to get a first deck */
const starts = [
  {
    icon: Download,
    key: 'import',
    href: '/decks/shared',
    gradient: 'from-indigo-100 to-indigo-200 dark:from-indigo-950 dark:to-indigo-900',
  },
  {
    icon: SquarePlus,
    key: 'create',
    href: '/guide/get-started/create-your-deck',
    gradient: 'from-emerald-100 to-emerald-200 dark:from-emerald-950 dark:to-emerald-900',
  },
] as const

const nextSteps = [
  { icon: BookOpen, key: 'habit' },
  { icon: TrendingUp, key: 'progress' },
] as const

export default function HomePage() {
  const t = useTranslations()
  const titleHighlight = t('home.hero.titleHighlight')

  return (
    <div>
      {/* Hero Section */}
      <section className="overflow-hidden bg-linear-to-br from-blue-50 via-indigo-50 to-blue-100 dark:bg-(--hero) dark:bg-none px-6 md:px-12">
        <div className="max-w-content mx-auto w-full grid grid-cols-1 md:grid-cols-[3fr_2fr] gap-6 md:gap-10 items-center py-6">
          <div className="animate-[fade-in-left_0.8s_ease-out_both]">
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold leading-tight text-balance mb-4">
              {t('home.hero.title')}
              {titleHighlight
                ? (
                  <span className="block">{titleHighlight}</span>
                )
                : null}
            </h1>
            <p className="text-base md:text-lg mb-6 max-w-xl leading-relaxed animate-[fade-in_0.6s_0.3s_ease-out_both]">
              {t('home.hero.subtitle')}
            </p>
            <div className="animate-[fade-in-up_0.5s_0.5s_ease-out_both]">
              <AppButtonLink
                href="/guide/background/what-is-retentio"
                variant="outline"
                size="lg"
                className={clsx(
                  'rounded-full border-2 border-black bg-black px-8 text-white dark:border-white',
                  'hover:bg-white hover:text-black',
                )}
              >
                {t('home.hero.learnMore')}
                <ArrowRight className="size-4" />
              </AppButtonLink>
            </div>
          </div>
          <HeroIllustration className="w-full max-w-36 md:max-w-88 h-auto mx-auto overflow-visible" />
        </div>
      </section>

      {/* Download Section */}
      <section className="py-5 md:py-8">
        <div className="text-center max-w-2xl mx-auto px-4 md:px-2">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">{t('home.cta.title')}</h2>
          <p className="text-gray-600 dark:text-gray-400 leading-relaxed mb-6">
            {t('home.cta.subtitle')}
          </p>
          <div className="flex flex-row flex-nowrap items-center justify-center gap-3">
            <a
              href={APP_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 sm:px-8 py-3.5 rounded-xl bg-accent text-accent-foreground font-medium text-base sm:text-lg hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <AppleIcon className="size-5 shrink-0" />
              {t('home.cta.button')}
            </a>
            <a
              href={ANDROID_INSTALL_PATH}
              className="inline-flex items-center gap-2 px-5 sm:px-8 py-3.5 rounded-xl bg-accent text-accent-foreground font-medium text-base sm:text-lg hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <GooglePlayIcon className="size-5 shrink-0" />
              {t('home.cta.androidButton')}
            </a>
          </div>
        </div>
      </section>

      {/* Collaborate Section */}
      <section id="collaborate" className="py-5 md:py-8 max-w-content px-4 md:px-2 mx-auto">
        <AnimatedSection className="text-center mb-6 max-w-3xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">{t('home.collaborate.sectionTitle')}</h2>
          <p className="text-gray-600 dark:text-gray-400 leading-relaxed text-lg">{t('home.collaborate.subtitle')}</p>
        </AnimatedSection>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {flow.map((item, i) => (
            <AnimatedSection key={item.key} delay={i * 120}>
              <div className="h-full flex flex-col gap-3 p-5 rounded-2xl border border-gray-200 dark:border-gray-700">
                <div className="w-11 h-11 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
                  <item.icon className="size-5" />
                </div>
                <h3 className="font-semibold">
                  {`${i + 1}. ${t(`home.collaborate.${item.key}.title` as 'home.collaborate.import.title')}`}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                  {t(`home.collaborate.${item.key}.description` as 'home.collaborate.import.description')}
                </p>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-5 md:py-8 max-w-content px-4 md:px-2 mx-auto">
        <AnimatedSection className="text-center mb-6">
          <h2 className="text-3xl md:text-4xl font-bold">{t('home.features.sectionTitle')}</h2>
        </AnimatedSection>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {features.map((feature, i) => (
            <AnimatedSection key={feature.key} delay={i * 150}>
              <div className="h-full text-center p-5 rounded-2xl border border-gray-200 dark:border-gray-700 hover:-translate-y-2 hover:shadow-lg transition-all duration-300">
                <div className="w-12 h-12 rounded-xl bg-accent text-accent-foreground flex items-center justify-center mx-auto mb-3">
                  <feature.icon className="size-6" />
                </div>
                <h3 className="text-lg font-semibold mb-2">
                  {t(`home.features.${feature.key}.title` as 'home.features.community.title')}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                  {t(`home.features.${feature.key}.description` as 'home.features.community.description')}
                </p>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-5 md:py-8 max-w-content px-4 md:px-2 mx-auto">
        <AnimatedSection className="text-center mb-6">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">{t('home.howItWorks.sectionTitle')}</h2>
          <p className="text-gray-600 dark:text-gray-400 leading-relaxed text-lg">{t('home.howItWorks.subtitle')}</p>
        </AnimatedSection>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {starts.map((start, i) => (
            <AnimatedSection key={start.key} delay={i * 150}>
              <AppLink
                href={start.href}
                className={clsx(
                  'h-full flex flex-col items-center text-center gap-3 p-6 md:p-8 rounded-2xl bg-linear-to-br',
                  'forest:from-surface forest:to-surface-tertiary hover:-translate-y-1 hover:shadow-lg transition-all',
                  start.gradient,
                )}
              >
                <start.icon className="size-12 forest:text-accent" />
                <h3 className="text-2xl font-semibold">
                  {t(`home.howItWorks.${start.key}.title` as 'home.howItWorks.import.title')}
                </h3>
                <p className="leading-relaxed max-w-sm">
                  {t(`home.howItWorks.${start.key}.description` as 'home.howItWorks.import.description')}
                </p>
                <span className="mt-auto pt-2 inline-flex items-center gap-1 font-semibold forest:text-accent">
                  {t(`home.howItWorks.${start.key}.link` as 'home.howItWorks.import.link')}
                  <ArrowRight className="size-4" />
                </span>
              </AppLink>
            </AnimatedSection>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          {nextSteps.map((step, i) => (
            <AnimatedSection key={step.key} delay={i * 150}>
              <div className="flex gap-4 md:px-4">
                <step.icon className="size-6 shrink-0 text-accent" />
                <div>
                  <h3 className="font-semibold mb-1">
                    {t(`home.howItWorks.${step.key}.title` as 'home.howItWorks.habit.title')}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                    {t(`home.howItWorks.${step.key}.description` as 'home.howItWorks.habit.description')}
                  </p>
                </div>
              </div>
            </AnimatedSection>
          ))}
        </div>
        <AnimatedSection className="text-center mt-6">
          <AppLink
            href="/guide/background/read-more"
            className="inline-flex items-center gap-1 font-semibold hover:gap-2 transition-all"
          >
            {t('home.howItWorks.readMore')}
            <ArrowRight className="size-4" />
          </AppLink>
        </AnimatedSection>
      </section>

      {/* About Section */}
      <section className="py-5 md:py-8 max-w-content px-4 md:px-2 mx-auto">
        <AnimatedSection className="text-center max-w-3xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold mb-4 ">{t('home.about.title')}</h2>
          <p className="text-gray-600 dark:text-gray-400 leading-relaxed text-lg">
            {t('home.about.description')}
          </p>
        </AnimatedSection>
      </section>
    </div>
  )
}

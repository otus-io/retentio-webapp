import StudySession from '@/components/study/StudySession'
import { getStudyTagsAction } from '@/modules/cards/cards.action'
import { getDeckService } from '@/modules/decks/decks.service'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'

export default async function Page(props: PageProps<'/decks/[id]'>) {
  const id = (await props.params).id
  const [data, tags] = await Promise.all([getDeckService(id), getStudyTagsAction(id)])
  if (!data.success) {
    notFound()
  }
  return <StudySession deck={data.data} tags={tags} />
}

export async function generateMetadata() {
  const t = await getTranslations()
  return {
    title: t('study.title'),
  } satisfies Metadata
}

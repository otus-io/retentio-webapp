import { redirect } from 'next/navigation'

/** Studying now happens on the deck screen itself, as in the mobile app; old links land there. */
export default async function Page(props: PageProps<'/decks/[id]/study'>) {
  redirect(`/decks/${(await props.params).id}`)
}

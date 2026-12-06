'use server'
import VerifyEmailPage, { generateMetadata as verifyEmailMetadata } from '../../verify-email/page'

/** Verify link mailed to app signups; the mobile app claims this path, so it only renders here without the app. */
export default async function Page(props: PageProps<'/app/verify-email'>) {
  return VerifyEmailPage({ params: props.params, searchParams: props.searchParams })
}

export async function generateMetadata() {
  return verifyEmailMetadata()
}

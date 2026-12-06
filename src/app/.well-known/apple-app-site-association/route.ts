import { IOS_APP_ID } from '@/config'

export const dynamic = 'force-static'

/**
 * Universal Links: lets the iOS app open shared deck pages and the verify links mailed to app signups (the query,
 * with its token, passes through). Must be JSON, at this exact path, with no redirect.
 */
export function GET() {
  return Response.json({
    applinks: {
      details: [
        {
          appIDs: [IOS_APP_ID],
          components: [{ '/': '/decks/shared/?*' }, { '/': '/app/verify-email' }],
        },
      ],
    },
  })
}

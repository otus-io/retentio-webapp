export const APP_NAME = 'Rete'
export const APP_DESC = 'Spaced Repetition System Powered by AI, Remember More, For Longer'
/** Canonical origin for metadata, sitemap, and robots (no trailing slash). */
export const SITE_URL = 'https://www.retentio.app'
export const API_BASE_URL = 'https://api.retentio.app:8443'
export const LOGIN_PATH = '/login'
/** Where login lands when no `redirect` is given. */
export const DECKS_PATH = '/decks'
export const REGISTER_PATH = '/register'
export const FORGOT_PASSWORD_PATH = '/forgot-password'
export const RESET_PASSWORD_PATH = '/reset-password'
export const VERIFY_EMAIL_PATH = '/verify-email'
export const JWT_COOKIE_NAME = 'retentio_token'
export const CONTACT_EMAIL = 'research@retentio.app'
/** Public App Store listing; Apple redirects each visitor to their own country's store. */
export const APP_STORE_URL = 'https://apps.apple.com/app/id6786440940'
/** Guide page explaining how to join Google Play testing and install the Android app. */
export const ANDROID_INSTALL_PATH = '/guide/get-started/install-android'
/** Android application id; must match public/.well-known/assetlinks.json. */
export const ANDROID_PACKAGE = 'srs.app.retentio'
/**
 * iOS `<Team ID>.<bundle id>`, served in /.well-known/apple-app-site-association. `com.example.retentio` is the
 * real shipped bundle id (retentio-frontend ios/Runner.xcodeproj, GoogleService-Info.plist), not a placeholder.
 */
export const IOS_APP_ID = 'JZ9VLSV94T.com.example.retentio'


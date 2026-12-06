import * as authApi from '@/api/auth'
import type {
  ChangeEmailDTO,
  DeleteAccountDTO,
  ForgotPasswordDTO,
  LoginDTO,
  RegisterDTO,
  ResetPasswordDTO,
  VerifyEmailDTO,
} from './auth.schema'
import { getToken, setToken, removeToken } from '@/lib/token'
import { ServiceResponse } from '@/lib/response'
import { RequestError } from '@/utils/request'

async function fetchProfileWithTokenService(token: string) {
  await setToken(token)
  try {
    return ServiceResponse.success(await authApi.getProfile())
  } catch (e) {
    await removeToken()
    return ServiceResponse.error('fetchProfileWithTokenService failed', e)
  }
}

export async function loginService(params: LoginDTO) {
  const { username, password } = params
  try {
    const loginRes = await authApi.login({ username, password })
    return await fetchProfileWithTokenService(loginRes.data.token)
  } catch (e) {
    await removeToken()
    return ServiceResponse.error('loginFailed failed', e)
  }
}

const USERNAME_TAKEN = 'Username already exists'
const MAX_USERNAME_ATTEMPTS = 3
const RANDOM_USERNAME_LENGTH = 10
const USERNAME_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789'

/** `user` plus 10 random lowercase letters or digits (36^10 combinations). */
function randomUsername() {
  const bytes = crypto.getRandomValues(new Uint32Array(RANDOM_USERNAME_LENGTH))
  return `user${Array.from(bytes, (b) => USERNAME_CHARS[b % USERNAME_CHARS.length]).join('')}`
}

/**
 * Starts a sign-up. The account exists only after the emailed link is opened, so there is no login here.
 * The username is random so it never reveals the email; a taken one is retried with a new one.
 */
export async function registerService(params: RegisterDTO) {
  const { password, email } = params
  let error: unknown
  for (let attempt = 0; attempt < MAX_USERNAME_ATTEMPTS; attempt++) {
    try {
      return ServiceResponse.success(await authApi.register({ username: randomUsername(), password, email }))
    } catch (e) {
      error = e
      if (!(e instanceof RequestError) || e.message !== USERNAME_TAKEN) break
    }
  }
  return ServiceResponse.error('registerFailed failed', error)
}

export async function forgotPasswordService(params: ForgotPasswordDTO) {
  try {
    return ServiceResponse.success(await authApi.forgotPassword(params))
  } catch (e) {
    return ServiceResponse.error('forgotPassword failed', e)
  }
}

export async function resetPasswordService(params: ResetPasswordDTO) {
  try {
    return ServiceResponse.success(await authApi.resetPassword(params))
  } catch (e) {
    return ServiceResponse.error('resetPassword failed', e)
  }
}

export async function verifyEmailService(params: VerifyEmailDTO) {
  try {
    return ServiceResponse.success(await authApi.verifyEmail(params))
  } catch (e) {
    return ServiceResponse.error('verifyEmail failed', e)
  }
}

export async function resendVerificationService(email: string) {
  try {
    return ServiceResponse.success(await authApi.resendVerification(email))
  } catch (e) {
    return ServiceResponse.error('resendVerification failed', e)
  }
}

export async function changeEmailService(params: ChangeEmailDTO) {
  try {
    return ServiceResponse.success(await authApi.changeEmail(params))
  } catch (e) {
    return ServiceResponse.error('changeEmail failed', e)
  }
}

export async function deleteAccountService(params: DeleteAccountDTO) {
  try {
    const res = await authApi.deleteAccount(params)
    await removeToken()
    return ServiceResponse.success(res)
  } catch (e) {
    // 404: account already gone. 500: the server may have gated the account and
    // blacklisted the token before failing (docs/api.md), so it cannot be reused.
    if (e instanceof RequestError && (e.status === 404 || e.status >= 500)) await removeToken()
    return ServiceResponse.error('deleteAccount failed', e)
  }
}

export async function getProfileService() {
  try {
    if (!await getToken()) {
      return ServiceResponse.error('token not found')
    }
    return ServiceResponse.success(await authApi.getProfile())
  } catch (e) {
    return ServiceResponse.error('getProfileService failed', e)
  }
}

export async function logoutService() {
  try {
    return ServiceResponse.success(await authApi.logout())
  } catch (e) {
    return ServiceResponse.error('logoutService failed', e)
  } finally {
    await removeToken()
  }
}

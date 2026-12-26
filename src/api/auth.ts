import { getChosenLocale } from '@/lib/locale.server'
import { request } from '@/utils/request'
import type {
  ChangeEmailDTO,
  ChangeEmailResponseDTO,
  DeleteAccountDTO,
  ForgotPasswordDTO,
  LoginDTO,
  LoginResponseDTO,
  ProfileResponseDTO,
  RegisterDTO,
  RegisterResponseDTO,
  ResetPasswordDTO,
  VerifyEmailDTO,
} from '@/modules/auth/auth.schema'

/**
 * 用户登录
 */
export function login(params: Pick<LoginDTO, 'username' | 'password'>) {
  return request<LoginResponseDTO>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(params),
  })
}

/**
 * 用户注册；发邮件的请求只在用户选过语言时带 language，否则由后端使用账号保存的语言
 */
export async function register(params: Pick<RegisterDTO, 'password' | 'email'> & { username: string }) {
  return request<RegisterResponseDTO>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ ...params, language: await getChosenLocale() }),
  })
}

/**
 * 请求密码重置邮件
 */
export async function forgotPassword(params: ForgotPasswordDTO) {
  return request<BaseApiResult<{ msg: string }>>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email: params.email, language: await getChosenLocale() }),
  })
}

/**
 * 使用令牌重置密码
 */
export function resetPassword(params: ResetPasswordDTO) {
  return request<BaseApiResult<{ msg: string }>>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({
      token: params.token,
      new_password: params.password,
    }),
  })
}

/**
 * 使用令牌验证邮箱
 */
export function verifyEmail(params: VerifyEmailDTO) {
  return request<BaseApiResult<{ msg: string }>>('/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ token: params.token }),
  })
}

/**
 * 重新发送验证邮件（始终返回 200，防止枚举邮箱）
 */
export async function resendVerification(email: string) {
  return request<BaseApiResult<{ msg: string }>>('/auth/resend-verification', {
    method: 'POST',
    body: JSON.stringify({ email, language: await getChosenLocale() }),
  })
}

/**
 * 修改邮箱；新邮箱需重新验证
 */
export async function changeEmail(params: ChangeEmailDTO) {
  return request<ChangeEmailResponseDTO>('/api/profile/email', {
    method: 'PATCH',
    body: JSON.stringify({ email: params.email, password: params.password, language: await getChosenLocale() }),
  })
}

/**
 * 删除账号（需确认密码）
 */
export function deleteAccount(params: DeleteAccountDTO) {
  return request<BaseApiResult<{ msg: string, username: string }>>('/api/profile', {
    method: 'DELETE',
    body: JSON.stringify({ password: params.password }),
  })
}

/**
 * 获取当前用户信息
 */
export function getProfile() {
  return request<ProfileResponseDTO>('/api/profile')
}

/**
 * 用户登出
 */
export function logout() {
  return request<BaseApiResult<{ msg: string }>>('/auth/logout', { method: 'POST' })
}

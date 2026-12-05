import { describe, expect, it } from 'vitest'
import {
  PASSWORD_SPACES,
  PASSWORD_TOO_LONG,
  PASSWORD_TOO_MANY_BYTES,
  PASSWORD_TOO_SHORT,
  PASSWORDS_MISMATCH,
  USERNAME_SPACES,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@/modules/auth/auth.schema'

describe('forgotPasswordSchema', () => {
  it('accepts a valid email', () => {
    const result = forgotPasswordSchema.safeParse({ email: 'user@example.com' })
    expect(result.success).toBe(true)
  })

  it('rejects an invalid email', () => {
    const result = forgotPasswordSchema.safeParse({ email: 'not-an-email' })
    expect(result.success).toBe(false)
  })
})

describe('registerSchema', () => {
  const valid = {
    email: 'a@b.com',
    password: 'password1',
  }

  it('accepts an email and password and asks for no username', () => {
    const result = registerSchema.safeParse(valid)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual(valid)
    }
  })

  it('rejects an invalid email', () => {
    const result = registerSchema.safeParse({ ...valid, email: 'not-an-email' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.email).toBeDefined()
    }
  })

  it('rejects a password with whitespace inside', () => {
    const result = registerSchema.safeParse({ ...valid, password: 'pass word1' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.password).toEqual([PASSWORD_SPACES])
    }
  })

  it('reports a too-short password only once', () => {
    const result = registerSchema.safeParse({ ...valid, password: 'a' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.password).toEqual([PASSWORD_TOO_SHORT])
    }
  })

  it('reports a too-long password', () => {
    const result = registerSchema.safeParse({ ...valid, password: 'a'.repeat(65) })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.password).toEqual([PASSWORD_TOO_LONG])
    }
  })

  it('stops after the character limit when a password is also over 72 bytes', () => {
    const result = registerSchema.safeParse({ ...valid, password: '😀'.repeat(65) })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.password).toEqual([PASSWORD_TOO_LONG])
    }
  })

  it('rejects a password that exceeds 72 bytes', () => {
    const result = registerSchema.safeParse({ ...valid, password: '😀'.repeat(19) })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.password).toEqual([PASSWORD_TOO_MANY_BYTES])
    }
  })

  it('accepts 18 emoji because they are 72 bytes', () => {
    expect(registerSchema.safeParse({ ...valid, password: '😀'.repeat(18) }).success).toBe(true)
  })
})

describe('loginSchema', () => {
  it('trims the username and keeps a short name', () => {
    const result = loginSchema.safeParse({ username: '  ab  ', password: 'password' })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.username).toBe('ab')
    }
    const padded = loginSchema.safeParse({ username: '  小明  ', password: 'password' })
    expect(padded.success).toBe(true)
    if (padded.success) {
      expect(padded.data.username).toBe('小明')
    }
    const short = loginSchema.safeParse({ username: ' a ', password: 'password' })
    expect(short.success).toBe(true)
    if (short.success) {
      expect(short.data.username).toBe('a')
    }
  })

  it('rejects whitespace inside the username and accepts it in the password', () => {
    const username = loginSchema.safeParse({ username: '  a b  ', password: 'password' })
    const password = loginSchema.safeParse({ username: 'ab', password: 'pass word' })
    const tab = loginSchema.safeParse({ username: 'ab', password: 'pass\tword' })
    expect(username.success).toBe(false)
    expect(password.success).toBe(true)
    expect(tab.success).toBe(true)
    if (!username.success) {
      expect(username.error.flatten().fieldErrors.username).toEqual([USERNAME_SPACES])
    }
  })

  it('accepts a short, long, or multi-byte password', () => {
    expect(loginSchema.safeParse({ username: 'a', password: 'short' }).success).toBe(true)
    expect(loginSchema.safeParse({ username: 'ab', password: 'a'.repeat(65) }).success).toBe(true)
    expect(loginSchema.safeParse({ username: 'ab', password: '😀'.repeat(19) }).success).toBe(true)
  })

  it('rejects an empty username or password', () => {
    expect(loginSchema.safeParse({ username: '   ', password: 'password' }).success).toBe(false)
    expect(loginSchema.safeParse({ username: 'ab', password: '' }).success).toBe(false)
  })
})

describe('resetPasswordSchema', () => {
  it('accepts matching passwords with a token', () => {
    const result = resetPasswordSchema.safeParse({
      token: 'abc',
      password: 'password1',
      confirmPassword: 'password1',
    })
    expect(result.success).toBe(true)
  })

  it('reports password length only on the password field', () => {
    const password = 'a'.repeat(65)
    const result = resetPasswordSchema.safeParse({
      token: 'abc',
      password,
      confirmPassword: password,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const errors = result.error.flatten().fieldErrors
      expect(errors.password).toEqual([PASSWORD_TOO_LONG])
      expect(errors.confirmPassword).toBeUndefined()
    }
  })

  it('rejects mismatched passwords with the locale-neutral sentinel', () => {
    const result = resetPasswordSchema.safeParse({
      token: 'abc',
      password: 'password1',
      confirmPassword: 'password2',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const confirmErrors = result.error.flatten().fieldErrors.confirmPassword
      expect(confirmErrors).toContain(PASSWORDS_MISMATCH)
    }
  })

  it('rejects an empty token', () => {
    const result = resetPasswordSchema.safeParse({
      token: '',
      password: 'password1',
      confirmPassword: 'password1',
    })
    expect(result.success).toBe(false)
  })
})

describe('verifyEmailSchema', () => {
  it('accepts a non-empty token', () => {
    expect(verifyEmailSchema.safeParse({ token: 'tok' }).success).toBe(true)
  })

  it('rejects an empty token', () => {
    expect(verifyEmailSchema.safeParse({ token: '' }).success).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import { AdminMeSchema, parseAdminResponse } from '@/core/adminValidation'

const admin = {
  id: 1,
  username: 'admin',
  display_name: '管理员',
  role: 'super_admin' as const,
  is_active: true,
  must_change_password: false,
  locked_until: null,
  last_login_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
}

describe('AdminMeSchema', () => {
  it('accepts the scoped quiz library field returned by /admin/auth/me', () => {
    const parsed = parseAdminResponse(AdminMeSchema, {
      admin,
      permissions: ['*'],
      quiz_library_scope: 'all',
      session_mode: 'normal',
      must_change_password: false,
    })
    expect(parsed.quiz_library_scope).toBe('all')
    expect(parsed.permissions).toEqual(['*'])
  })

  it('still accepts /me payloads without the optional quiz scope', () => {
    const parsed = parseAdminResponse(AdminMeSchema, {
      admin,
      permissions: [],
      session_mode: 'restricted',
      must_change_password: true,
    })
    expect(parsed.quiz_library_scope).toBeUndefined()
  })
})

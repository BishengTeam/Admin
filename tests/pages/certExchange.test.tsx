import { describe, expect, it } from 'vitest'
import { adminRoutes } from '@/routes'
import { buildMenuItems, findActiveRoute } from '@/layouts/AdminLayout'

describe('cert exchange workbench', () => {
  it('sits under the certification menu and needs a sangfor review permission', () => {
    const route = findActiveRoute('certification/cert-exchange', adminRoutes)

    expect(route?.meta?.title).toBe('换证中心')
    expect(route?.meta?.permissions).toEqual(['sangfor:info_review', 'sangfor:payment_review'])
  })

  it('is reachable for a sangfor reviewer but hidden from unrelated roles', () => {
    const sangforMenu = buildMenuItems(
      adminRoutes,
      ['sangfor:info_review'],
      true,
      'cert_admin',
    ) as Array<{ key: string; children?: Array<{ key: string }> }>
    const quizMenu = buildMenuItems(adminRoutes, ['quiz:list'], true, 'quiz_admin') as Array<{
      key: string
      children?: Array<{ key: string }>
    }>

    const certificationKeys = sangforMenu.find((item) => item.key === 'certification')?.children?.map((item) => item.key)
    expect(certificationKeys).toContain('certification/cert-exchange')
    expect(quizMenu.map((item) => item.key)).not.toContain('certification')
  })
})

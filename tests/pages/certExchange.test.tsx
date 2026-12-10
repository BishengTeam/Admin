import { describe, expect, it } from 'vitest'
import { adminRoutes } from '@/routes'
import { buildMenuItems, findActiveRoute } from '@/layouts/AdminLayout'

describe('cert exchange workbench', () => {
  it('sits under content operations with a dedicated permission', () => {
    const route = findActiveRoute('operations/cert-exchange', adminRoutes)

    expect(route?.meta?.title).toBe('证书置换中心')
    // 2026-12-10 恢复内置证书置换：菜单常驻显示
    expect(route?.meta?.hidden).toBeFalsy()
    expect(route?.meta?.permissions).toEqual([
      'cert_exchange:read',
      'cert_exchange:write',
      'sangfor:info_review',
      'sangfor:payment_review',
    ])
  })

  it('keeps the old certification URL as a hidden redirect', () => {
    const legacy = findActiveRoute('certification/cert-exchange', adminRoutes)

    expect(legacy?.meta?.hidden).toBe(true)
    expect(legacy?.meta?.title).toBe('证书置换中心')
    expect(legacy?.element).toBeTruthy()
  })

  it('is reachable for cert exchange managers and legacy sangfor reviewers', () => {
    const contentKeys = (permissions: string[]) => {
      const menu = buildMenuItems(adminRoutes, permissions, true, 'operations_admin') as Array<{
        key: string
        children?: Array<{ key: string }>
      }>
      return menu
        .find((item) => item.key === 'content-operations')
        ?.children?.map((item) => item.key)
    }

    expect(contentKeys(['cert_exchange:read'])).toContain('operations/cert-exchange')
    expect(contentKeys(['sangfor:info_review'])).toContain('operations/cert-exchange')
    expect(contentKeys(['activity:list'])).not.toContain('operations/cert-exchange')
  })

  it('is hidden from unrelated roles', () => {
    const quizMenu = buildMenuItems(adminRoutes, ['quiz:list'], true, 'quiz_admin') as Array<{ key: string }>

    expect(quizMenu.map((item) => item.key)).not.toContain('content-operations')
  })
})

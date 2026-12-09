import { describe, expect, it } from 'vitest'
import { adminRoutes } from '@/routes'
import { buildMenuItems, findActiveRoute } from '@/layouts/AdminLayout'

describe('cert exchange workbench', () => {
  it('is kept as a hidden route with a dedicated permission', () => {
    const route = findActiveRoute('operations/cert-exchange', adminRoutes)

    expect(route?.meta?.title).toBe('证书置换中心')
    // 2026-12-09 起换证改走竞赛详情页跳外部登记表：菜单隐藏，路由与接口保留
    expect(route?.meta?.hidden).toBe(true)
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

  it('no longer appears in the content operations menu', () => {
    const contentKeys = (permissions: string[]) => {
      const menu = buildMenuItems(adminRoutes, permissions, true, 'operations_admin') as Array<{
        key: string
        children?: Array<{ key: string }>
      }>
      return menu
        .find((item) => item.key === 'content-operations')
        ?.children?.map((item) => item.key)
    }

    expect(contentKeys(['cert_exchange:read', 'activity:list'])).not.toContain('operations/cert-exchange')
    expect(contentKeys(['sangfor:info_review', 'activity:list'])).not.toContain('operations/cert-exchange')
  })

  it('is hidden from unrelated roles', () => {
    const quizMenu = buildMenuItems(adminRoutes, ['quiz:list'], true, 'quiz_admin') as Array<{ key: string }>

    expect(quizMenu.map((item) => item.key)).not.toContain('content-operations')
  })
})

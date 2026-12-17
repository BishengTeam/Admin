import { beforeEach, describe, expect, it, vi } from 'vitest'

const http = {
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}

vi.mock('@/core/request', () => ({ http }))

describe('activityService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    http.get.mockResolvedValue({ items: [], total: 0, page: 1, page_size: 20 })
  })

  it('omits category for normal activities (backend only accepts yingcai)', async () => {
    const { activityService } = await import('@/services/activity')

    await activityService.list({ keyword: '讲座', category: 'normal', page: 1, page_size: 20 })

    expect(http.get).toHaveBeenCalledWith('/admin/activities', {
      params: { keyword: '讲座', page: 1, page_size: 20 },
    })
    const sent = http.get.mock.calls[0][1].params
    expect('category' in sent).toBe(false)
  })

  it('keeps category=yingcai for the yingcai page', async () => {
    const { activityService } = await import('@/services/activity')

    await activityService.list({ category: 'yingcai', page: 1, page_size: 20 })

    expect(http.get).toHaveBeenCalledWith('/admin/activities', {
      params: { category: 'yingcai', page: 1, page_size: 20 },
    })
  })

  it('omits category when exporting normal activity registrations', async () => {
    const { activityService } = await import('@/services/activity')

    await activityService.exportRegistrations('normal')

    expect(http.get).toHaveBeenCalledWith('/admin/activities/export', {
      params: undefined,
      responseType: 'blob',
      timeout: 60000,
    })
  })

  it('keeps category=yingcai when exporting yingcai registrations', async () => {
    const { activityService } = await import('@/services/activity')

    await activityService.exportRegistrations('yingcai')

    expect(http.get).toHaveBeenCalledWith('/admin/activities/export', {
      params: { category: 'yingcai' },
      responseType: 'blob',
      timeout: 60000,
    })
  })
})

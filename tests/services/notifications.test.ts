import { beforeEach, describe, expect, it, vi } from 'vitest'

const http = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/core/request', () => ({ http }))

import { notificationService } from '@/services/notifications'

describe('notificationService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads the unread count from the dedicated endpoint', async () => {
    http.get.mockResolvedValue({ count: 3 })

    await expect(notificationService.unreadCount()).resolves.toEqual({ count: 3 })
    expect(http.get).toHaveBeenCalledWith('/admin/notifications/unread-count')
  })

  it('marks one notification and all notifications as read', async () => {
    http.post.mockResolvedValue({ id: 9, read_at: '2026-12-16T10:00:00+08:00' })

    await notificationService.markRead(9)
    expect(http.post).toHaveBeenCalledWith('/admin/notifications/9/read')

    await notificationService.markAllRead()
    expect(http.post).toHaveBeenCalledWith('/admin/notifications/read-all')
  })
})

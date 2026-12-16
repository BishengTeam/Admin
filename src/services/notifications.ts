import { http } from '@/core/request'
import type { PageData, PageParams } from '@/types/api'
import type { AdminNotification } from '@/types/notification'

export const notificationService = {
  /** GET /admin/notifications */
  async list(
    params: { unread_only?: boolean } & PageParams,
  ): Promise<PageData<AdminNotification>> {
    return http.get<PageData<AdminNotification>>('/admin/notifications', { params })
  },

  /** GET /admin/notifications/unread-count */
  async unreadCount(): Promise<{ count: number }> {
    return http.get<{ count: number }>('/admin/notifications/unread-count')
  },

  /** POST /admin/notifications/read-all */
  async markAllRead(): Promise<{ updated: number }> {
    return http.post<{ updated: number }>('/admin/notifications/read-all')
  },

  /** POST /admin/notifications/:id/read */
  async markRead(id: number): Promise<AdminNotification> {
    return http.post<AdminNotification>(`/admin/notifications/${id}/read`)
  },
}

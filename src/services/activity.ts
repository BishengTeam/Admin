import { http } from '@/core/request'
import type { Activity, ActivityRegistration } from '@/types/activity'
import type { PageData, PageParams } from '@/types/api'

/**
 * 管理端活动列表/导出的查询契约：category 只接受 `yingcai`，缺省即普通活动
 * （后端 app/api/admin/activities.py 的 CategoryQuery）。
 * 页面按专区固定传 normal | yingcai，normal 必须转成缺省，否则后端返回
 * 422「参数校验失败」，列表与导出都会失败。
 */
function toCategoryQuery(category?: string): 'yingcai' | undefined {
  return category === 'yingcai' ? 'yingcai' : undefined
}

export const activityService = {
  async list(params: { keyword?: string; category?: string } & PageParams): Promise<PageData<Activity>> {
    const { category, ...query } = params
    const categoryQuery = toCategoryQuery(category)
    return http.get<PageData<Activity>>('/admin/activities', {
      params: categoryQuery ? { ...query, category: categoryQuery } : query,
    })
  },
  async create(data: Partial<Activity>): Promise<Activity> {
    return http.post<Activity>('/admin/activities', data)
  },
  async update(id: number, data: Partial<Activity>): Promise<void> {
    return http.put<void>(`/admin/activities/${id}`, data)
  },
  async delete(id: number): Promise<void> {
    return http.delete<void>(`/admin/activities/${id}`)
  },
  async listRegistrations(
    activityId: number,
    params: PageParams,
  ): Promise<PageData<ActivityRegistration>> {
    return http.get<PageData<ActivityRegistration>>(
      `/admin/activities/${activityId}/registrations`,
      { params },
    )
  },
  async exportRegistrations(category?: string): Promise<Blob> {
    const categoryQuery = toCategoryQuery(category)
    return http.get<Blob>('/admin/activities/export', {
      params: categoryQuery ? { category: categoryQuery } : undefined,
      responseType: 'blob',
      timeout: 60000,
    })
  },
}

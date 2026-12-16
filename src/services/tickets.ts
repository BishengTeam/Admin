import { http } from '@/core/request'
import type { PageData, PageParams } from '@/types/api'
import type { Ticket, TicketAssignee, TicketStatus } from '@/types/ticket'

export interface TicketBatchStatusResult {
  updated: number
  skipped: number
}

export const ticketService = {
  /** GET /admin/tickets */
  async list(params: { status?: string } & PageParams): Promise<PageData<Ticket>> {
    return http.get<PageData<Ticket>>('/admin/tickets', { params })
  },

  /** GET /admin/tickets/mine —— 分配给当前管理员的工单 */
  async mine(params: { status?: string } & PageParams): Promise<PageData<Ticket>> {
    return http.get<PageData<Ticket>>('/admin/tickets/mine', { params })
  },

  /** GET /admin/tickets/:id */
  async get(id: number): Promise<Ticket> {
    return http.get<Ticket>(`/admin/tickets/${id}`)
  },

  /** GET /admin/tickets/assignees —— 改派弹窗可选的管理员 */
  async assignees(): Promise<TicketAssignee[]> {
    return http.get<TicketAssignee[]>('/admin/tickets/assignees')
  },

  /** PUT /admin/tickets/:id */
  async update(
    id: number,
    data: { status?: string; teacher_id?: number; assigned_admin_id?: number | null },
  ): Promise<Ticket> {
    return http.put<Ticket>(`/admin/tickets/${id}`, data)
  },

  /** POST /admin/tickets/batch-status —— 单事务批量改状态，返回更新/跳过条数 */
  async batchUpdateStatus(ids: number[], status: TicketStatus): Promise<TicketBatchStatusResult> {
    return http.post<TicketBatchStatusResult>('/admin/tickets/batch-status', { ids, status })
  },
}

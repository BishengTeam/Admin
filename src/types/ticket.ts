export interface Ticket {
  id: number
  user_id: number
  user_nickname?: string | null
  teacher_id: number | null
  assigned_admin_id?: number | null
  assigned_admin_name?: string | null
  content: string | null
  status: string
  created_at: string
  updated_at: string
}

export interface TicketAssignee {
  id: number
  display_name: string
  role: string
}

export type TicketStatus = 'waiting_manual' | 'processing' | 'resolved'

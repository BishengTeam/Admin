export interface AdminNotification {
  id: number
  kind: string
  title: string
  content: string | null
  ticket_id: number | null
  read_at: string | null
  created_at: string
}

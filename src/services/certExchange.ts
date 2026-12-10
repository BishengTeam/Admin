import { http } from '@/core/request'

export type CertExchangeStatus = 'draft' | 'open' | 'closed' | 'archived'

export interface CertExchangeBankAccount {
  account_name: string
  bank_name: string
  account_number: string
  transfer_note?: string | null
}

export interface CertExchangeBatch {
  id: number
  title: string
  direction_code: string
  /** 绑定的认证产品（决定归属厂商与收款/退款审核权限）；历史批次为空 */
  cert_product_id?: number | null
  cert_product_name?: string | null
  vendor?: 'h3c' | 'nisp' | 'renshe' | 'sangfor' | null
  /** 对应竞赛（competition.id）：小程序竞赛详情页未配置外链时跳该批次 */
  competition_id?: number | null
  competition_title?: string | null
  pass_score: number
  fee_cents: number
  fee_yuan: string
  notice: string
  wechat_id: string
  contact_qq: string
  contact_phone: string
  contact_email: string
  qr_image_url: string
  cover_url: string
  status: CertExchangeStatus
  open_at: string | null
  close_at: string | null
  is_open: boolean
  candidate_count: number
  query_count: number
  order_count: number
  paid_count: number
  created_at: string
  updated_at: string
}

export interface CertExchangeBatchInput {
  title: string
  direction_code?: string
  cert_product_id?: number | null
  competition_id?: number | null
  pass_score?: number
  fee_cents?: number
  notice?: string | null
  wechat_id?: string | null
  contact_qq?: string | null
  contact_phone?: string | null
  contact_email?: string | null
  qr_image_url?: string | null
  cover_url?: string | null
  bank_account?: CertExchangeBankAccount | null
  open_at?: string | null
  close_at?: string | null
  status?: CertExchangeStatus
}

export interface CertExchangeCandidate {
  id: number
  name: string
  phone: string
  score: number
  qq: string
  id_card: string
  school: string
  source_row: number | null
  created_at: string
}

export interface ImportRow {
  row: number
  name: string
  phone: string
  score: number | null
  qq: string | null
  id_card: string | null
  school: string | null
  status: 'ok' | 'error'
  message: string
}

export interface ImportPreview {
  rows: ImportRow[]
  total: number
  valid: number
  invalid: number
  first_error: ImportRow | null
}

export interface ImportResult {
  imported: number
  mode: 'append' | 'replace'
  import_id: string
}

export interface CertExchangeQueryLog {
  id: number
  batch_id: number
  user_id: number
  matched: boolean
  result_score: number | null
  ip: string | null
  created_at: string
}

interface PageData<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export const certExchangeService = {
  batches: () => http.get<CertExchangeBatch[]>('/admin/cert-exchange/batches'),

  createBatch: (data: CertExchangeBatchInput) =>
    http.post<CertExchangeBatch>('/admin/cert-exchange/batches', data),

  updateBatch: (id: number, data: Partial<CertExchangeBatchInput>) =>
    http.put<CertExchangeBatch>(`/admin/cert-exchange/batches/${id}`, data),

  archiveBatch: (id: number) =>
    http.post<CertExchangeBatch>(`/admin/cert-exchange/batches/${id}/archive`),

  previewImport: (id: number, file: File, mode: 'append' | 'replace') => {
    const body = new FormData()
    body.append('file', file)
    return http.post<ImportPreview>(`/admin/cert-exchange/batches/${id}/import/preview?mode=${mode}`, body, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  importCandidates: (id: number, file: File, mode: 'append' | 'replace') => {
    const body = new FormData()
    body.append('file', file)
    return http.post<ImportResult>(`/admin/cert-exchange/batches/${id}/import?mode=${mode}`, body, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  candidates: (id: number, params: { keyword?: string; page: number; page_size: number }) =>
    http.get<PageData<CertExchangeCandidate>>(`/admin/cert-exchange/batches/${id}/candidates`, { params }),

  deleteCandidate: (id: number, candidateId: number) =>
    http.delete<{ deleted: number }>(`/admin/cert-exchange/batches/${id}/candidates/${candidateId}`),

  clearCandidates: (id: number) =>
    http.delete<{ deleted: number; skipped: number }>(`/admin/cert-exchange/batches/${id}/candidates`),

  queries: (params: { batch_id?: number; page: number; page_size: number }) =>
    http.get<PageData<CertExchangeQueryLog>>('/admin/cert-exchange/queries', { params }),

  exportBatch: (id: number) =>
    http.get<Blob>(`/admin/cert-exchange/batches/${id}/export`, { responseType: 'blob' }),

  uploadQr: (file: File) => {
    const body = new FormData()
    body.append('file', file)
    return http.post<{ url: string }>('/admin/cert-exchange/qr', body, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}

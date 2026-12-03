import { http } from '@/core/request'
import type { PageData, PageParams } from '@/types/api'
import type {
  H3cExamBatch,
  H3cExamBatchPayload,
  H3cExportJob,
  H3cExportArtifactType,
  H3cExportItem,
  H3cExportPrecheckResponse,
  H3cExportRegistrationType,
  H3cBatchFinalReviewResult,
  H3cBatchFinalReviewTarget,
  H3cRefund,
  H3cRegistration,
  H3cRegistrationStatus,
  H3cRegistrationType,
} from '@/types/h3c'

function reauthHeaders(token: string) {
  return { headers: { 'X-Reauth-Token': token } }
}

export const h3cService = {
  listBatches(
    params: PageParams & { keyword?: string; status?: string; certification_code?: string },
  ): Promise<PageData<H3cExamBatch>> {
    return http.get('/admin/cert-products/h3c/batches', { params })
  },
  getBatch(id: number): Promise<H3cExamBatch> {
    return http.get(`/admin/cert-products/h3c/batches/${id}`)
  },
  createBatch(data: H3cExamBatchPayload): Promise<H3cExamBatch> {
    return http.post('/admin/cert-products/h3c/batches', data)
  },
  updateBatch(id: number, data: H3cExamBatchPayload): Promise<H3cExamBatch> {
    return http.put(`/admin/cert-products/h3c/batches/${id}`, data)
  },
  publishBatch(id: number): Promise<H3cExamBatch> {
    return http.post(`/admin/cert-products/h3c/batches/${id}/publish`)
  },
  closeBatchRegistration(id: number): Promise<H3cExamBatch> {
    return http.post(`/admin/cert-products/h3c/batches/${id}/close-registration`)
  },
  finalizeBatch(id: number): Promise<H3cExamBatch> {
    return http.post(`/admin/cert-products/h3c/batches/${id}/finalize`)
  },
  archiveBatch(id: number): Promise<H3cExamBatch> {
    return http.post(`/admin/cert-products/h3c/batches/${id}/archive`)
  },
  cancelBatch(id: number, reauthToken: string): Promise<H3cExamBatch> {
    return http.post(`/admin/cert-products/h3c/batches/${id}/cancel`, {}, reauthHeaders(reauthToken))
  },
  listRegistrations(params: PageParams & {
    batch_id?: number
    registration_type?: H3cRegistrationType
    payment_state?: string
    status?: H3cRegistrationStatus
    keyword?: string
    has_valid_export?: boolean
  }): Promise<PageData<H3cRegistration>> {
    return http.get('/admin/cert-products/h3c/registrations', { params })
  },

  getRegistration(id: number): Promise<H3cRegistration> {
    return http.get(`/admin/cert-products/h3c/registrations/${id}`)
  },
  reviewRegistration(id: number, data: {
    decision: 'approved' | 'rejected'
    reason_code?: string
    reason_detail?: string
    rejected_material_types?: string[]
    allowed_fields?: string[]
  }): Promise<H3cRegistration> {
    return http.post(`/admin/cert-products/h3c/registrations/${id}/review`, data)
  },
  rejectAndRefund(
    id: number,
    data: { reason_code: string; reason_detail: string },
    reauthToken: string,
  ): Promise<H3cRegistration> {
    return http.post(
      `/admin/cert-products/h3c/registrations/${id}/reject-refund`,
      data,
      reauthHeaders(reauthToken),
    )
  },
  rejectRegistration(
    id: number,
    data: { reason_code: string; reason_detail: string },
    reauthToken: string,
  ): Promise<H3cRegistration> {
    return http.post(
      `/admin/cert-products/h3c/registrations/${id}/reject`,
      data,
      reauthHeaders(reauthToken),
    )
  },
  rejectRefund(id: number, reason: string, reauthToken: string): Promise<H3cRefund> {
    return http.post(
      `/admin/cert-products/h3c/refunds/${id}/reject`,
      { reason },
      reauthHeaders(reauthToken),
    )
  },
  finalReview(
    id: number,
    exportItemId: number,
    reasonDetail: string,
    reauthToken: string,
  ): Promise<H3cRegistration> {
    return http.post(
      `/admin/cert-products/h3c/registrations/${id}/final-review`,
      { decision: 'approved', export_item_id: exportItemId, reason_detail: reasonDetail },
      reauthHeaders(reauthToken),
    )
  },
  batchFinalReview(
    exportJobId: number,
    registrationIds: number[],
    reauthToken: string,
  ): Promise<{ items: Array<{ registration_id: number; success: boolean; reason: string | null }> }> {
    return http.post(
      '/admin/cert-products/h3c/final-reviews/batch',
      { export_job_id: exportJobId, registration_ids: registrationIds },
      reauthHeaders(reauthToken),
    )
  },
  batchFinalReviewTargets(
    targets: H3cBatchFinalReviewTarget[],
    reauthToken: string,
  ): Promise<{ items: H3cBatchFinalReviewResult[] }> {
    return http.post(
      '/admin/cert-products/h3c/final-reviews/batch',
      { targets },
      reauthHeaders(reauthToken),
    )
  },
  closeRegistration(id: number, reason: string, reauthToken: string): Promise<H3cRegistration> {
    return http.post(
      `/admin/cert-products/h3c/registrations/${id}/close`,
      { reason_detail: reason },
      reauthHeaders(reauthToken),
    )
  },
  listRefunds(params: PageParams & {
    registration_id?: number
    batch_id?: number
    keyword?: string
    reason_code?: string
    request_kind?: string
    requested_at_start?: string
    requested_at_end?: string
    group?: 'pending' | 'processing' | 'abnormal'
    status?: string
  }): Promise<PageData<H3cRefund>> {
    return http.get('/admin/cert-products/h3c/refunds', { params })
  },
  confirmRefund(id: number, reauthToken: string): Promise<H3cRefund> {
    return http.post(
      `/admin/cert-products/h3c/refunds/${id}/confirm`,
      {},
      reauthHeaders(reauthToken),
    )
  },
  createExport(data: {
    batch_id: number
    registration_type?: H3cExportRegistrationType
    artifact_type: H3cExportArtifactType
    include_statuses: H3cRegistrationStatus[]
    registration_ids?: number[]
  }): Promise<H3cExportJob> {
    return http.post('/admin/cert-products/h3c/exports', data)
  },
  precheckExport(data: {
    batch_id: number
    registration_ids?: number[]
    registration_type?: H3cRegistrationType
    status?: H3cRegistrationStatus | null
    payment_state?: string
    has_valid_export?: boolean
    keyword?: string
  }): Promise<H3cExportPrecheckResponse> {
    return http.post('/admin/cert-products/h3c/exports/precheck', data)
  },
  listExports(params: PageParams & { batch_id?: number; status?: string }): Promise<PageData<H3cExportJob>> {
    return http.get('/admin/cert-products/h3c/exports', { params })
  },
  listExportItems(
    jobId: number,
    params: PageParams & {
      registration_type?: H3cRegistrationType
      current_status?: H3cRegistrationStatus
      is_valid?: boolean
      keyword?: string
    },
  ): Promise<PageData<H3cExportItem>> {
    return http.get(`/admin/cert-products/h3c/exports/${jobId}/items`, { params })
  },
  getExportUrl(id: number, reauthToken: string): Promise<{ url: string; expires_in: number }> {
    return http.get(`/admin/cert-products/h3c/exports/${id}/download-url`, reauthHeaders(reauthToken))
  },
}

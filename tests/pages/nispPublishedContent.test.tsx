import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { message } from 'antd'
import NispBatchOverrides from '@/pages/certification/components/vendors/nisp/BatchOverrides'
import { hasConfiguredContent } from '@/pages/certification/components/vendors/nisp/batchContent'

const mocks = vi.hoisted(() => ({
  listBatches: vi.fn(),
  updateBatch: vi.fn(),
  listProducts: vi.fn(),
}))

vi.mock('@/services/nisp', () => ({
  nispService: {
    listBatches: mocks.listBatches,
    updateBatch: mocks.updateBatch,
    createFullBatch: vi.fn(),
    getBatch: vi.fn(),
    publishBatch: vi.fn(),
    closeRegistration: vi.fn(),
    cancelBatch: vi.fn(),
    listRegistrations: vi.fn(),
    listReviewBatchOptions: vi.fn(),
  },
}))
vi.mock('@/services/certProduct', () => ({
  certProductService: { list: mocks.listProducts },
}))
vi.mock('@/components/ConsultationGroupDialog', () => ({
  ConsultationGroupDialog: () => null,
}))

const publishedBatch = {
  id: 9,
  plan_id: 19,
  level: '2' as const,
  plan_name: 'NISP二级已发布批次',
  plan_status: 'published',
  apply_start: '2026-12-01T00:00:00Z',
  apply_end: '2026-12-10T00:00:00Z',
  exam_date: '2026-12-20T00:00:00Z',
  exam_location: '测试考点',
  description: '旧说明',
  registration_notice: '旧注意事项',
  capacity: 30,
  occupied_count: 0,
  training_org: null,
  training_teacher: null,
  training_address: null,
  training_start: null,
  training_end: null,
  consultation_group_qrcode_url: null,
  level1_price_cents: 0,
  level2_price_cents: 48000,
  payment_timeout_minutes: 30,
  resubmission_window_hours: 72,
  max_resubmissions: 2,
  max_material_bytes: 10 * 1024 * 1024,
  registration_counts: {},
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
}

beforeEach(() => {
  let current = { ...publishedBatch }
  mocks.listProducts.mockResolvedValue({ items: [], total: 0, page: 1, page_size: 100 })
  mocks.listBatches.mockImplementation(async () => ({
    items: [{ ...current }],
    total: 1,
    page: 1,
    page_size: 20,
  }))
  mocks.updateBatch.mockImplementation(async (_id: number, payload: Record<string, unknown>) => {
    current = { ...current, ...payload }
    return current
  })
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn(() => ({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  })
  vi.spyOn(message, 'success').mockImplementation(() => (() => {}) as ReturnType<typeof message.success>)
  vi.spyOn(message, 'error').mockImplementation(() => (() => {}) as ReturnType<typeof message.error>)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('NISP published batch content editing', () => {
  it('only submits description and registration_notice for published batches', async () => {
    render(
      <MemoryRouter>
        <NispBatchOverrides />
      </MemoryRouter>,
    )
    await screen.findByText('NISP二级已发布批次')
    fireEvent.click(screen.getByText('更多'))
    fireEvent.click(await screen.findByText('编辑展示内容'))

    expect(await screen.findByText(/已发布批次仅允许修改展示内容/)).toBeTruthy()
    const description = screen.getByPlaceholderText('选填。介绍本批次安排、适用人群等')
    const notice = screen.getByPlaceholderText('选填。如退改规则、材料要求、考试纪律等')
    fireEvent.change(description, { target: { value: '  新说明  ' } })
    fireEvent.change(notice, { target: { value: '   ' } })
    fireEvent.click(screen.getByText('保存展示内容'))

    await waitFor(() => expect(mocks.updateBatch).toHaveBeenCalledTimes(1))
    const [id, payload] = mocks.updateBatch.mock.calls[0]
    expect(id).toBe(9)
    expect(payload).toEqual({
      description: '新说明',
      registration_notice: null,
    })
    expect(payload).not.toHaveProperty('name')
    expect(payload).not.toHaveProperty('capacity')
    expect(payload).not.toHaveProperty('price_cents')
    expect(payload).not.toHaveProperty('apply_start')
    await waitFor(() => expect(mocks.listBatches.mock.calls.length).toBeGreaterThanOrEqual(2))
  })

  it('treats whitespace-only content as not configured', () => {
    expect(hasConfiguredContent('   ', '  ')).toBe(false)
    expect(hasConfiguredContent('说明', '  ')).toBe(true)
    expect(hasConfiguredContent(null, '注意事项')).toBe(true)
  })
})

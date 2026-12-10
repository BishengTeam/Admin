import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { BatchFormModal } from '@/pages/certExchange/BatchFormModal'
import { certExchangeService } from '@/services/certExchange'
import { certProductService } from '@/services/certProduct'
import { competitionAdminService } from '@/services/competition'
import type { CertExchangeBatch } from '@/services/certExchange'

vi.mock('@/services/certExchange', () => ({
  certExchangeService: {
    createBatch: vi.fn().mockResolvedValue({}),
    updateBatch: vi.fn().mockResolvedValue({}),
  },
}))

vi.mock('@/services/certProduct', () => ({
  certProductService: { list: vi.fn() },
}))

vi.mock('@/services/competition', () => ({
  competitionAdminService: { list: vi.fn() },
}))

function batch(overrides: Partial<CertExchangeBatch> = {}): CertExchangeBatch {
  return {
    id: 3,
    title: '绑定产品的批次',
    direction_code: 'SCSA-S',
    cert_product_id: 10,
    cert_product_name: '信息安全管理员',
    vendor: 'renshe',
    pass_score: 600,
    fee_cents: 38000,
    fee_yuan: '380.00',
    notice: '',
    wechat_id: '',
    contact_qq: '',
    contact_phone: '',
    contact_email: '',
    qr_image_url: '',
    cover_url: '',
    status: 'draft',
    open_at: null,
    close_at: null,
    is_open: false,
    candidate_count: 0,
    query_count: 0,
    order_count: 0,
    paid_count: 0,
    created_at: '2026-12-08 10:00:00',
    updated_at: '2026-12-08 10:00:00',
    ...overrides,
  }
}

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation(() => ({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(certProductService.list).mockResolvedValue({
    items: [
      { id: 10, code: 'RS-ZY', chinese_name: '信息安全管理员', is_active: true },
      { id: 11, code: 'SCSA-S', chinese_name: '安全服务认证工程师 SCSA-S', is_active: true },
      { id: 12, code: 'OLD', chinese_name: '已停用产品', is_active: false },
    ],
    total: 3,
    page: 1,
    page_size: 100,
  } as never)
  vi.mocked(competitionAdminService.list).mockResolvedValue({
    items: [{ id: 7, name: '2026 年 AI 安全竞赛' }],
    total: 1,
    page: 1,
    page_size: 100,
  } as never)
})

afterEach(() => cleanup())

describe('cert exchange batch form product binding', () => {
  it('offers all contact methods for below-pass students', async () => {
    render(<BatchFormModal open batch={batch()} onClose={() => {}} onSaved={() => {}} />)

    expect(await screen.findByText('联系方式')).toBeTruthy()
    expect(screen.getByText('QQ 号')).toBeTruthy()
    expect(screen.getByText('联系电话')).toBeTruthy()
    expect(screen.getByText('邮箱')).toBeTruthy()
  })

  it('offers an entry cover cropped like the activity cards', async () => {
    render(<BatchFormModal open batch={batch()} onClose={() => {}} onSaved={() => {}} />)

    expect(await screen.findByText('入口封面')).toBeTruthy()
    expect(screen.getByText(/留空时入口卡只显示标题与状态角标/)).toBeTruthy()
  })

  it('shows the bound product and submits cert_product_id', async () => {
    render(<BatchFormModal open batch={batch()} onClose={() => {}} onSaved={() => {}} />)

    await waitFor(() => expect(certProductService.list).toHaveBeenCalled())
    expect(await screen.findByText(/信息安全管理员/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))

    await waitFor(() => {
      expect(certExchangeService.updateBatch).toHaveBeenCalledWith(
        3,
        expect.objectContaining({ cert_product_id: 10 }),
      )
    })
  })

  it('creates a batch without a product by sending null', async () => {
    render(<BatchFormModal open batch={null} onClose={() => {}} onSaved={() => {}} />)

    await waitFor(() => expect(certProductService.list).toHaveBeenCalled())
    fireEvent.change(screen.getByPlaceholderText(/2026 全国 AI 安全竞赛/), {
      target: { value: '未绑定产品的批次' },
    })
    fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))

    await waitFor(() => {
      expect(certExchangeService.createBatch).toHaveBeenCalledWith(
        expect.objectContaining({ cert_product_id: null }),
      )
    })
  })

  it('binds the batch to a competition and submits competition_id', async () => {
    render(<BatchFormModal open batch={batch({ competition_id: 7 })} onClose={() => {}} onSaved={() => {}} />)

    await waitFor(() => expect(competitionAdminService.list).toHaveBeenCalled())
    // 表单回填后展示对应竞赛名称
    expect(await screen.findByText('2026 年 AI 安全竞赛')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))

    await waitFor(() => {
      expect(certExchangeService.updateBatch).toHaveBeenCalledWith(
        3,
        expect.objectContaining({ competition_id: 7 }),
      )
    })
  })
})

import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Modal, message } from 'antd'
import { RefundWorkbench } from '@/components/RefundWorkbench'

const mocks = vi.hoisted(() => ({
  permissions: ['nisp:payment_review'] as string[],
  reauth: vi.fn(),
  list: vi.fn(),
  batchOptions: vi.fn(),
  confirmNisp: vi.fn(),
  rejectNisp: vi.fn(),
  rejectH3c: vi.fn(),
  decideRenshe: vi.fn(),
}))

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ permissions: mocks.permissions }),
}))
vi.mock('@/hooks/useReauthentication', () => ({
  useReauthentication: () => ({ ensureReauthenticated: mocks.reauth, reauthDialog: null }),
}))
vi.mock('@/services/refundWorkbench', () => ({
  refundWorkbenchService: {
    list: mocks.list,
    batchOptions: mocks.batchOptions,
    normalize: (_vendor: string, row: unknown) => row,
  },
}))
vi.mock('@/services/offlinePayment', () => ({
  offlinePaymentService: { detail: vi.fn() },
  CHANNEL_LABELS: { bank_transfer: '银行转账', wechat: '微信支付', unknown: '未知' },
}))
vi.mock('@/services/nisp', () => ({
  nispService: { confirmRefund: mocks.confirmNisp, rejectRefund: mocks.rejectNisp },
}))
vi.mock('@/services/renshe', () => ({
  rensheService: { decideRefund: mocks.decideRenshe },
}))
vi.mock('@/services/h3c', () => ({
  h3cService: { confirmRefund: vi.fn(), rejectRefund: mocks.rejectH3c },
}))

const refund = {
  id: 11,
  registrationId: 19,
  orderId: 117,
  outTradeNo: null,
  requestKind: 'review_failed',
  reasonCode: 'review_failed',
  reasonDetail: null,
  amountCents: 50_000,
  status: 'requested',
  requestedAt: '2026-11-24T09:05:03Z',
  approvedAt: null,
  outRefundNo: null,
  processingAt: null,
  succeededAt: null,
  lastError: null,
  retryCount: 0,
  candidateName: '张三',
  registrationNo: 'REG-19',
  batchId: 31,
  batchName: '十一月批次',
  productLabel: 'NISP',
  paymentChannel: 'bank_transfer',
}

beforeEach(() => {
  mocks.permissions = ['nisp:payment_review']
  mocks.reauth.mockReset().mockResolvedValue('reauth-token')
  mocks.list.mockReset().mockResolvedValue({
    items: [refund],
    total: 1,
    page: 1,
    page_size: 10,
    status_counts: { requested: 1 },
  })
  mocks.batchOptions.mockReset().mockResolvedValue([])
  mocks.confirmNisp.mockReset().mockResolvedValue({ ...refund, status: 'approved' })
  mocks.rejectNisp.mockReset().mockResolvedValue({ ...refund, status: 'rejected' })
  mocks.rejectH3c.mockReset().mockResolvedValue({ ...refund, status: 'rejected' })
  mocks.decideRenshe.mockReset().mockResolvedValue({ ...refund, status: 'approved' })
  vi.spyOn(message, 'success').mockImplementation(() => (() => {}) as ReturnType<typeof message.success>)
  vi.spyOn(message, 'warning').mockImplementation(() => (() => {}) as ReturnType<typeof message.warning>)
  vi.spyOn(message, 'error').mockImplementation(() => (() => {}) as ReturnType<typeof message.error>)
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn(() => ({ matches: false, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  })
})

afterEach(() => {
  cleanup()
  Modal.destroyAll()
  vi.restoreAllMocks()
})

async function openConfirm(title: string, button: string) {
  expect(await screen.findByRole('button', { name: button })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: button }))
  const dialog = await screen.findByRole('dialog')
  expect(dialog).toHaveTextContent(title)
  return dialog
}

it('nisp payment reviewer reauthenticates before confirming a refund', async () => {
  render(<MemoryRouter><RefundWorkbench vendor='nisp' /></MemoryRouter>)
  const dialog = await openConfirm('确认 NISP 退款', '审批退款')
  fireEvent.click(await screen.findByRole('button', { name: '确认退款' }))
  await waitFor(() => expect(mocks.reauth).toHaveBeenCalledTimes(1))
  await waitFor(() => expect(mocks.confirmNisp).toHaveBeenCalledWith(11, 'reauth-token'))
  expect(dialog).toBeTruthy()
})

it('renshe payment reviewer (non super admin) can approve with reauth', async () => {
  mocks.permissions = ['renshe:payment_review']
  render(<MemoryRouter><RefundWorkbench vendor='renshe' /></MemoryRouter>)
  await waitFor(() => expect(mocks.list).toHaveBeenCalled())
  expect(await screen.findByRole('button', { name: /批\s*准/ })).toBeTruthy()
  await openConfirm('批准职业技能等级认证退款', '批 准')
  fireEvent.click(await screen.findByRole('button', { name: '确认批准' }))
  await waitFor(() => expect(mocks.reauth).toHaveBeenCalledTimes(1))
  await waitFor(() => expect(mocks.decideRenshe).toHaveBeenCalledWith(11, { decision: 'approved' }, 'reauth-token'))
})

it('hides renshe approval actions without payment review grant', async () => {
  mocks.permissions = ['renshe:info_review']
  render(<MemoryRouter><RefundWorkbench vendor='renshe' /></MemoryRouter>)
  await waitFor(() => expect(mocks.list).toHaveBeenCalled())
  expect(screen.queryByRole('button', { name: /批\s*准/ })).toBeNull()
  expect(screen.queryByRole('button', { name: /驳\s*回/ })).toBeNull()
})

it('nisp payment reviewer can reject a refund with a reason and reauth', async () => {
  render(<MemoryRouter><RefundWorkbench vendor='nisp' /></MemoryRouter>)
  fireEvent.click(await screen.findByRole('button', { name: /驳\s*回/ }))
  const dialog = await screen.findByRole('dialog')
  expect(dialog).toHaveTextContent('驳回退款申请')
  expect(dialog).toHaveTextContent('报名将退回信息审核补正队列')
  expect(
    screen.getByPlaceholderText('该原因将展示给考生'),
  ).toBeTruthy()
  fireEvent.change(screen.getByRole('textbox', { name: '驳回原因' }), {
    target: { value: '银行流水与订单不一致' },
  })
  fireEvent.click(screen.getByRole('button', { name: '确认驳回' }))
  await waitFor(() => expect(mocks.reauth).toHaveBeenCalledTimes(1))
  await waitFor(() => expect(mocks.rejectNisp).toHaveBeenCalledWith(
    11,
    '银行流水与订单不一致',
    'reauth-token',
  ))
})

it('explains why non-review_failed refunds cannot be rejected', async () => {
  mocks.list.mockResolvedValue({
    items: [{ ...refund, requestKind: 'batch_cancelled' }],
    total: 1,
    page: 1,
    page_size: 10,
    status_counts: { requested: 1 },
  })
  render(<MemoryRouter><RefundWorkbench vendor='nisp' /></MemoryRouter>)
  expect(await screen.findByText('不可驳回')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /驳\s*回/ })).toBeNull()
  expect(screen.getByRole('button', { name: '审批退款' })).toBeTruthy()
})

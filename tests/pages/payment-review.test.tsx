import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import PaymentReviewPage from '@/pages/payment-review'

const mocks = vi.hoisted(() => ({ permissions: ['h3c:payment_review'] }))

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ permissions: mocks.permissions }),
}))
vi.mock('@/components/RefundWorkbench', () => ({
  RefundWorkbench: ({ vendor }: { vendor: string }) => (
    <div>refund-workbench:{vendor}</div>
  ),
}))

afterEach(() => cleanup())

it('shows only vendors the administrator can review for payment', () => {
  mocks.permissions = ['h3c:payment_review', 'nisp:payment_review']
  render(<MemoryRouter><PaymentReviewPage /></MemoryRouter>)
  expect(screen.getByText('refund-workbench:h3c')).toBeTruthy()
  expect(screen.getByRole('tab', { name: 'NISP' })).toBeTruthy()
  expect(screen.queryByRole('tab', { name: '深信服' })).toBeNull()
})

it('shows an explicit empty state without payment grants', () => {
  mocks.permissions = ['renshe:info_review']
  render(<MemoryRouter><PaymentReviewPage /></MemoryRouter>)
  expect(screen.getByText(/没有认证流水审核权限/)).toBeTruthy()
  expect(screen.getByRole('link', { name: /前往 职业技能等级认证 信息审核/ })).toHaveAttribute(
    'href',
    '/admin/certification/renshe',
  )
})

it('honors the vendor query parameter from the certification fallback', () => {
  mocks.permissions = ['h3c:payment_review', 'nisp:payment_review']
  render(
    <MemoryRouter initialEntries={['/payment-review?vendor=nisp']}>
      <PaymentReviewPage />
    </MemoryRouter>,
  )
  expect(screen.getByText('refund-workbench:nisp')).toBeTruthy()
})

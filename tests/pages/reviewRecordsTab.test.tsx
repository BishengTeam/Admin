import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import ReviewRecordsTab from '@/pages/users/components/ReviewRecordsTab'
import { userService } from '@/services/users'
import type { ReviewRecord } from '@/types/user'

vi.mock('@/services/users', () => ({
  userService: { reviewHistory: vi.fn() },
}))

function record(overrides: Partial<ReviewRecord> = {}): ReviewRecord {
  return {
    id: 1,
    target_type: 'identity',
    target_id: 101,
    reviewer_id: 7,
    reviewer_name: '认证运营',
    action: 'approve',
    comment: null,
    created_at: '2026-12-08T10:00:00Z',
    target_label: '张三 138****8000',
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
  vi.mocked(userService.reviewHistory).mockResolvedValue({
    items: [
      record(),
      record({
        id: 2,
        target_type: 'order',
        target_id: 88,
        reviewer_id: 9,
        reviewer_name: null,
        action: 'reject',
        comment: '材料不清晰',
        target_label: 'CEX202612080001',
      }),
    ],
    total: 2,
    page: 1,
    page_size: 20,
  })
})

afterEach(() => cleanup())

describe('user review records tab', () => {
  it('renders audit rows with readable target labels and reviewer fallback', async () => {
    render(<ReviewRecordsTab />)

    expect(await screen.findByText('张三 138****8000')).toBeTruthy()
    expect(screen.getByText('CEX202612080001')).toBeTruthy()
    expect(screen.getByText('认证运营')).toBeTruthy()
    expect(screen.getByText('#9')).toBeTruthy()
    expect(screen.getByText('材料不清晰')).toBeTruthy()
  })

  it('opens the reviewed user from the target link', async () => {
    const onOpenUser = vi.fn()
    render(<ReviewRecordsTab onOpenUser={onOpenUser} />)

    fireEvent.click(await screen.findByText('张三 138****8000'))

    expect(onOpenUser).toHaveBeenCalledWith(101)
  })

  it('passes filters to the review history query', async () => {
    render(<ReviewRecordsTab />)
    await screen.findByText('张三 138****8000')

    fireEvent.change(screen.getByPlaceholderText('手机号 / 姓名 / 订单号'), {
      target: { value: '13800138000' },
    })
    fireEvent.click(screen.getByRole('button', { name: /查\s*询/ }))

    await waitFor(() => {
      expect(userService.reviewHistory).toHaveBeenLastCalledWith(
        expect.objectContaining({ keyword: '13800138000', page: 1 }),
      )
    })
  })
})

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import UserList from '@/pages/users'
import { userService } from '@/services/users'

vi.mock('@/services/users', () => ({
  userService: {
    list: vi.fn(),
    reviewSummary: vi.fn(),
  },
}))

vi.mock('@/hooks/usePermission', () => ({
  usePermission: vi.fn(() => true),
}))

describe('user review summary', () => {
  beforeAll(() => {
    const native = window.getComputedStyle.bind(window)
    vi.spyOn(window, 'getComputedStyle').mockImplementation(element => native(element))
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
    vi.mocked(userService.list).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 20,
    })
    vi.mocked(userService.reviewSummary).mockResolvedValue({
      identity_pending_count: 3,
      student_pending_count: 2,
      latest_pending: [],
    })
  })

  afterEach(cleanup)

  it('shows separate pending counts and filters the existing user list', async () => {
    render(<UserList />)

    expect(await screen.findByText('3')).toBeInTheDocument()
    expect(await screen.findByText('2')).toBeInTheDocument()
    fireEvent.click(screen.getByText('3'))
    await waitFor(() => expect(userService.list).toHaveBeenCalledWith(
      expect.objectContaining({ identity_status: 'pending' }),
    ))
  })

  it('shows an explicit empty state when both queues are empty', async () => {
    vi.mocked(userService.reviewSummary).mockResolvedValue({
      identity_pending_count: 0,
      student_pending_count: 0,
      latest_pending: [],
    })
    render(<UserList />)

    expect(await screen.findAllByText('暂无待审核用户')).not.toHaveLength(0)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('hides the pending empty alert on the approved and rejected tabs', async () => {
    vi.mocked(userService.reviewSummary).mockResolvedValue({
      identity_pending_count: 0,
      student_pending_count: 0,
      latest_pending: [],
    })
    render(<UserList />)

    // 「全部」tab 下这条提示仍然表示待审队列为空
    expect(await screen.findByRole('alert')).toBeInTheDocument()

    fireEvent.click(screen.getByText('已通过'))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())

    fireEvent.click(screen.getByText('已驳回'))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  })

  it('shows the user nickname instead of the user id column', async () => {
    vi.mocked(userService.list).mockResolvedValue({
      items: [{
        id: 112,
        openid: 'openid-112',
        phone: '17748493418',
        nickname: '林安',
        is_active: true,
        created_at: '2026-12-18T15:33:03+08:00',
      }],
      total: 1,
      page: 1,
      page_size: 20,
    })
    render(<UserList />)

    expect(await screen.findByText('林安')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: '用户昵称' })).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: '用户 ID' })).toBeNull()
  })
})

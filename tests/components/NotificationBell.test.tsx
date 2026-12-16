import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const state = vi.hoisted(() => ({
  unreadCount: vi.fn(),
  list: vi.fn(),
  markRead: vi.fn(),
  markAllRead: vi.fn(),
  navigate: vi.fn(),
}))

vi.mock('react-router-dom', () => ({ useNavigate: () => state.navigate }))
vi.mock('@/hooks/usePermission', () => ({ usePermission: () => false }))
vi.mock('@/services/notifications', () => ({
  notificationService: {
    unreadCount: state.unreadCount,
    list: state.list,
    markRead: state.markRead,
    markAllRead: state.markAllRead,
  },
}))

import NotificationBell from '@/components/NotificationBell'

describe('NotificationBell', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(query => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })
    state.unreadCount.mockResolvedValue({ count: 1 })
    state.list.mockResolvedValue({
      items: [{
        id: 9,
        kind: 'ticket_assigned',
        title: '题目反馈待处理',
        content: '工单 #3（题目 #456）：答案有误',
        ticket_id: 3,
        read_at: null,
        created_at: '2026-12-16T10:00:00+08:00',
      }],
      total: 1,
      page: 1,
      page_size: 20,
    })
    state.markRead.mockResolvedValue({ id: 9, read_at: '2026-12-16T10:01:00+08:00' })
  })
  afterEach(cleanup)

  it('loads the unread badge and opens the assigned ticket on click', async () => {
    render(<NotificationBell />)

    await waitFor(() => expect(state.unreadCount).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: '站内通知' }))

    expect(await screen.findByText('题目反馈待处理')).toBeTruthy()
    fireEvent.click(screen.getByText('题目反馈待处理'))

    await waitFor(() => {
      expect(state.markRead).toHaveBeenCalledWith(9)
      expect(state.navigate).toHaveBeenCalledWith('/admin/my-feedback?ticket_id=3')
    })
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const state = vi.hoisted(() => ({
  list: vi.fn(),
  mine: vi.fn(),
  get: vi.fn(),
  update: vi.fn(),
  batchUpdateStatus: vi.fn(),
  assignees: vi.fn(),
  permission: vi.fn(),
}))

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
}))
vi.mock('@/hooks/usePermission', () => ({ usePermission: (code: string) => state.permission(code) }))
vi.mock('@/services/tickets', () => ({
  ticketService: {
    list: state.list,
    mine: state.mine,
    get: state.get,
    update: state.update,
    batchUpdateStatus: state.batchUpdateStatus,
    assignees: state.assignees,
  },
}))

import TicketManagement from '@/pages/tickets/index'
import MyFeedback from '@/pages/tickets/my'

function page(items: unknown[]) {
  return { items, total: items.length, page: 1, page_size: 20 }
}

const ticket = {
  id: 11,
  user_id: 1,
  user_nickname: '林安',
  teacher_id: null,
  assigned_admin_id: 7,
  assigned_admin_name: '李老师',
  content: 'A',
  status: 'waiting_manual',
  created_at: '2026-12-16T10:00:00+08:00',
  updated_at: '2026-12-16T10:00:00+08:00',
}

describe('ticket assignment UI', () => {
  beforeEach(() => {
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
    vi.clearAllMocks()
    state.list.mockResolvedValue(page([ticket]))
    state.mine.mockResolvedValue(page([ticket]))
    state.assignees.mockResolvedValue([{ id: 7, display_name: '李老师', role: 'quiz_admin' }])
  })
  afterEach(cleanup)

  it('mine mode reads only assigned tickets and hides manager actions', async () => {
    state.permission.mockReturnValue(false)
    render(<MyFeedback />)

    await waitFor(() => expect(state.mine).toHaveBeenCalled())
    expect(state.list).not.toHaveBeenCalled()
    expect(screen.queryByText('批量标记已解决')).toBeNull()
    expect(screen.queryByText('改派')).toBeNull()
  })

  it('shows the assignee and opens the reassign dialog for managers', async () => {
    state.permission.mockReturnValue(true)
    render(<TicketManagement />)

    expect(await screen.findByText('李老师')).toBeTruthy()
    fireEvent.click(screen.getByText('改派'))
    expect(await screen.findByText('指定处理人 · 工单 #11')).toBeTruthy()
    expect(screen.getByText('选择管理员后，对方会在后台顶栏收到未读通知；清空则改为未分配。')).toBeTruthy()
  })

  it('shows the user nickname instead of the user id column', async () => {
    state.permission.mockReturnValue(false)
    render(<TicketManagement />)

    expect(await screen.findByText('林安')).toBeTruthy()
    expect(screen.getByText('用户昵称')).toBeTruthy()
    expect(screen.queryByText('用户 ID')).toBeNull()
  })
})

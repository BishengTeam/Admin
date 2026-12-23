import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import QuizAuditLogs from '@/pages/quiz/audit-logs'
import { quizService } from '@/services/quiz'
import type { AuditLog } from '@/types/quiz'

vi.mock('@/services/quiz', () => ({
  quizService: { listAuditLogs: vi.fn() },
}))

function auditLog(overrides: Partial<AuditLog> = {}): AuditLog {
  return {
    id: 1,
    actor_type: 'admin',
    admin_id: 2,
    admin_name: '王管理',
    permission: 'quiz:write',
    request_id: 'req-1',
    ip_address: '127.0.0.1',
    action: 'question.update',
    object_type: 'question',
    object_id: 101,
    result: 'succeeded',
    changed_fields: null,
    target_ids: null,
    error_summary: null,
    created_at: '2026-12-23T10:00:00+08:00',
    ...overrides,
  }
}

describe('quiz audit log operator', () => {
  beforeAll(() => {
    const computedStyle = window.getComputedStyle.bind(window)
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => computedStyle(element))
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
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
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    })
  })
  beforeEach(() => { vi.clearAllMocks() })
  afterEach(cleanup)

  it('shows the admin display name, keeps system rows and falls back to the admin id', async () => {
    vi.mocked(quizService.listAuditLogs).mockResolvedValue({
      items: [
        auditLog(),
        auditLog({ id: 2, actor_type: 'admin', admin_id: 5, admin_name: null }),
        auditLog({ id: 3, actor_type: 'system', admin_id: null, admin_name: null }),
      ],
      total: 3,
      page: 1,
      page_size: 20,
    })

    render(<QuizAuditLogs />)

    expect(await screen.findByText('王管理')).toBeInTheDocument()
    expect(screen.queryByText('管理员 #2')).not.toBeInTheDocument()
    expect(screen.getByText('管理员 #5')).toBeInTheDocument()
    expect(screen.getByText('system')).toBeInTheDocument()

    const detailButtons = screen.getAllByRole('button').filter(
      (button) => button.textContent?.replace(/\s/g, '') === '查看',
    )
    fireEvent.click(detailButtons[0])
    expect(await screen.findByText('审计详情 #1')).toBeInTheDocument()
    expect(screen.getAllByText('王管理').length).toBeGreaterThanOrEqual(2)
  })
})

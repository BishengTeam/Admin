import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import QuizStudentData from '@/pages/quiz/student-data'
import { quizService } from '@/services/quiz'

vi.mock('@/services/quiz', () => ({ quizService: {
  listLibraries: vi.fn(),
  listActivationCodeBatches: vi.fn(),
  listStudentStats: vi.fn(),
  exportStudentStatsCsv: vi.fn(),
} }))

const BATCH_NOTE = '26 全国 AI 安全竞赛-成都工业职业技术学院'

const rosterRow = {
  user_id: 5,
  name: null,
  name_source: 'none' as const,
  phone_masked: null,
  practice_total_attempts: 12,
  practice_first_attempts: 8,
  practice_first_correct: 6,
  practice_first_accuracy: 75,
  practice_answered_questions: 8,
  practice_active_days: 3,
  practice_last_at: '2026-11-20T10:00:00Z',
  exam_count: 0,
  exam_average_score: null,
  exam_high_score: null,
  exam_low_score: null,
  exam_pass_count: 0,
  exam_pass_rate: null,
  exam_last_at: null,
  activation_code: 'ABCD-1234-EFGH-5678',
  redeemed_at: '2026-11-20T02:00:00Z',
}

beforeAll(() => {
  const computedStyle = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation(element => computedStyle(element))
  Object.defineProperty(window, 'matchMedia', { writable: true, value: vi.fn(() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() {} })) })
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(quizService.listLibraries).mockResolvedValue([
    { id: 9, name: '网络基础' } as never,
  ])
  vi.mocked(quizService.listActivationCodeBatches).mockResolvedValue([
    { note: BATCH_NOTE, code_count: 50, redeemed_count: 43, revoked_count: 0, last_created_at: '2026-11-20T02:00:00Z' },
    { note: null, code_count: 6, redeemed_count: 1, revoked_count: 2, last_created_at: '2026-11-18T02:00:00Z' },
  ])
  vi.mocked(quizService.listStudentStats).mockResolvedValue({
    items: [rosterRow], total: 1, page: 1, page_size: 20,
  })
})
afterEach(() => { cleanup() })

async function pickOption(combobox: HTMLElement, label: string) {
  fireEvent.mouseDown(combobox)
  fireEvent.click(await screen.findByText(label, { selector: '.ant-select-item-option-content' }))
}

describe('学生数据 · 批次筛选', () => {
  it('选题库后加载批次；选批次后按名册查询、展示汇总条与激活码列', async () => {
    render(<MemoryRouter><QuizStudentData /></MemoryRouter>)

    const [librarySelect, batchSelect] = screen.getAllByRole('combobox')
    await pickOption(librarySelect, '网络基础')

    await waitFor(() => expect(quizService.listActivationCodeBatches).toHaveBeenCalledWith(9, expect.any(AbortSignal)))
    // 未选批次：维持旧口径，不带 note 参数
    await waitFor(() => expect(quizService.listStudentStats).toHaveBeenCalled())
    expect(vi.mocked(quizService.listStudentStats).mock.calls[0][0]).toMatchObject({ library_id: 9 })
    expect(vi.mocked(quizService.listStudentStats).mock.calls[0][0]).not.toHaveProperty('note')
    expect(screen.queryByText(/本批 50 个码/)).not.toBeInTheDocument()

    await pickOption(batchSelect, BATCH_NOTE)

    await waitFor(() => expect(vi.mocked(quizService.listStudentStats).mock.lastCall?.[0]).toMatchObject({
      library_id: 9,
      note: BATCH_NOTE,
      page: 1,
    }))
    expect(await screen.findByText('本批 50 个码 · 已兑换 43 · 未兑换 7')).toBeVisible()
    expect(screen.getByRole('columnheader', { name: '激活码' })).toBeInTheDocument()
    expect(await screen.findByText('ABCD-1234-EFGH-5678')).toBeVisible()
  }, 20_000)

  it('「（无备注）」批次翻译成 note_is_null，哨兵值不外发', async () => {
    render(<MemoryRouter><QuizStudentData /></MemoryRouter>)
    const [librarySelect, batchSelect] = screen.getAllByRole('combobox')
    await pickOption(librarySelect, '网络基础')
    await waitFor(() => expect(quizService.listActivationCodeBatches).toHaveBeenCalled())
    await pickOption(batchSelect, '（无备注）')

    await waitFor(() => expect(vi.mocked(quizService.listStudentStats).mock.lastCall?.[0]).toMatchObject({
      library_id: 9,
      note_is_null: true,
    }))
    expect(vi.mocked(quizService.listStudentStats).mock.lastCall?.[0]).not.toHaveProperty('note')
  }, 20_000)

  it('导出带上批次筛选，文件名含批次备注', async () => {
    vi.mocked(quizService.exportStudentStatsCsv).mockResolvedValue(new Blob(['x']))
    const createObjectURL = vi.fn(() => 'blob:mock')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL })
    const clicks: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function mockClick(this: HTMLAnchorElement) {
      clicks.push(this.download)
    })

    render(<MemoryRouter><QuizStudentData /></MemoryRouter>)
    const [librarySelect, batchSelect] = screen.getAllByRole('combobox')
    await pickOption(librarySelect, '网络基础')
    await waitFor(() => expect(quizService.listActivationCodeBatches).toHaveBeenCalled())
    await pickOption(batchSelect, BATCH_NOTE)
    await waitFor(() => expect(screen.getByRole('button', { name: /导出 CSV/ })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: /导出 CSV/ }))

    await waitFor(() => expect(quizService.exportStudentStatsCsv).toHaveBeenCalledWith({
      library_id: 9,
      date_from: undefined,
      date_to: undefined,
      note: BATCH_NOTE,
    }))
    await waitFor(() => expect(clicks[0]).toContain(BATCH_NOTE))
  }, 20_000)
})

import { useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import PlatformQuestionPicker from '@/pages/classrooms/PlatformQuestionPicker'
import { classroomService } from '@/services/classroom'
import type { ClassroomPlatformQuestion } from '@/types/classroom'

const mocks = vi.hoisted(() => ({
  listPlatformLibraries: vi.fn(),
  getPlatformLibraryTree: vi.fn(),
  listPlatformQuestions: vi.fn(),
}))

vi.mock('@/services/classroom', () => ({
  classroomService: {
    listPlatformLibraries: mocks.listPlatformLibraries,
    getPlatformLibraryTree: mocks.getPlatformLibraryTree,
    listPlatformQuestions: mocks.listPlatformQuestions,
  },
}))

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn(() => ({
      matches: false, addListener() {}, removeListener() {}, addEventListener() {},
      removeEventListener() {}, dispatchEvent() {}, media: '',
    })),
  })
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(classroomService.listPlatformLibraries).mockResolvedValue([
    { id: 7, name: '课堂可用题库', question_count: 1 },
  ])
  vi.mocked(classroomService.getPlatformLibraryTree).mockResolvedValue({
    library_id: 7,
    modules: [{ id: 3, name: '模块一' }],
    knowledge_points: [{ id: 5, module_id: 3, name: '知识点一' }],
  })
  vi.mocked(classroomService.listPlatformQuestions).mockResolvedValue({
    items: [{
      id: 101,
      library_id: 7,
      module_id: 3,
      knowledge_point_id: 5,
      question_type: 'single_choice',
      question_text: '平台题目A',
      options: { A: '甲', B: '乙' },
      image_urls: [],
      option_image_urls: {},
      score: 2.5,
      updated_at: null,
    }],
    total: 1,
    page: 1,
    page_size: 10,
  })
})

afterEach(cleanup)

function Harness() {
  const [selected, setSelected] = useState<Record<number, ClassroomPlatformQuestion>>({})
  return (
    <PlatformQuestionPicker
      open
      selected={selected}
      onChange={(next) => setSelected(next)}
      onClose={() => {}}
    />
  )
}

it('平台选题弹窗支持勾选、保留已选与清空', async () => {
  render(<Harness />)

  expect(await screen.findByText('平台题目A')).toBeInTheDocument()
  await waitFor(() => expect(classroomService.listPlatformQuestions).toHaveBeenCalled())
  const checkboxes = screen.getAllByRole('checkbox')
  fireEvent.click(checkboxes[checkboxes.length - 1])
  expect(await screen.findByRole('button', { name: '完成选题（1）' })).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: '清空已选' }))
  expect(await screen.findByRole('button', { name: '完成选题（0）' })).toBeInTheDocument()
})

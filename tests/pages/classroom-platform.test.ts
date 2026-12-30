import { describe, expect, it } from 'vitest'
import { readFile } from 'node:fs/promises'
import {
  platformAnswerText,
  platformCorrectAnswerText,
  platformOptionCorrect,
  platformOptionSelected,
} from '@/utils/classroomPlatform'

describe('classroom platform question presentation', () => {
  it('formats platform native answers for teacher review', () => {
    const fill = {
      question_type: 'fill_blank' as const,
      options: {},
      correct_answer: [['甲', 'A'], ['乙']],
    }
    expect(platformCorrectAnswerText(fill)).toBe('空1：甲 / A；空2：乙')
    expect(platformAnswerText(fill, ['甲', ''])).toBe('空1：甲；空2：未填')

    const multiple = {
      question_type: 'multiple_choice' as const,
      options: { A: '甲', B: '乙', C: '丙' },
      correct_answer: ['A', 'C'],
    }
    expect(platformOptionCorrect(multiple, 'C')).toBe(true)
    expect(platformOptionSelected(multiple, ['A', 'C'], 'B')).toBe(false)
    expect(platformAnswerText(multiple, ['A', 'C'])).toBe('A. 甲；C. 丙')
  })

  it('classroom quiz creation exposes platform bank as a separate source', async () => {
    const page = await readFile('src/pages/classrooms/QuizzesTab.tsx', 'utf8')
    const service = await readFile('src/services/classroom.ts', 'utf8')

    expect(page).toContain("value: 'platform'")
    expect(page).toContain('PlatformQuestionPicker')
    expect(page).toContain("question_source: 'platform' as const")
    expect(service).toContain('/admin/classrooms/platform-bank/libraries')
    expect(service).toContain('/admin/classrooms/platform-bank/questions')
  })
})

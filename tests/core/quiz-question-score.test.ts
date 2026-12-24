import { describe, it, expect } from 'vitest'
import {
  QuestionSchema,
  QuizV2QuestionCreateSchema,
  QuizV2QuestionSchema,
  QuizV2QuestionUpdateSchema,
} from '@/core/validation'

// 后端契约 score 是 Decimal，pydantic v2 JSON 序列化为字符串（如 "1.0"）。
// 2026-10-22 题库导入后题目带 score，列表接口触发 Zod 校验失败——
// 响应 schema 统一用 coerce 兼容数字/字符串，null 保持 null。
describe('quiz question response score coercion', () => {
  const baseQuestion = {
    id: 1,
    category_id: 1,
    question_type: 'judge',
    status: 'draft',
    question_text: '题干',
    normalized_question_text: '题干',
    options: null,
    correct_answer: 'A',
    explanation: null,
    image_urls: [],
    option_image_urls: {},
    tags: [],
    ever_published: false,
    published_at: null,
    disabled_at: null,
    lock_version: 1,
    created_by: 1,
    updated_by: 1,
    created_at: '2026-10-22T12:00:00Z',
    updated_at: '2026-10-22T12:00:00Z',
  }

  it('QuestionSchema 接受字符串分数并转为数字', () => {
    const parsed = QuestionSchema.parse({ ...baseQuestion, score: '1.0' })
    expect(parsed.score).toBe(1)
  })

  it('QuestionSchema 的 score 为 null 时保持 null', () => {
    const parsed = QuestionSchema.parse({ ...baseQuestion, score: null })
    expect(parsed.score).toBeNull()
  })

  it('QuizV2QuestionSchema 接受字符串分数并转为数字', () => {
    const parsed = QuizV2QuestionSchema.parse({
      ...baseQuestion,
      library_id: 6,
      module_id: 5,
      knowledge_point_id: 22,
      deleted_at: null,
      restore_until: null,
      current_revision_id: null,
      current_revision_no: null,
      pending_revision_id: null,
      pending_revision_no: null,
      has_pending_revision: false,
      score: '2.5',
    })
    expect(parsed.score).toBe(2.5)
  })
})

// 请求 schema 为 strict，字段漏声明会在发请求前直接报 unrecognized_keys。
describe('quiz v2 question request score/tags', () => {
  const createBase = {
    knowledge_point_id: 22,
    question_type: 'essay' as const,
    question_text: '题干',
  }

  it('创建请求接受 score 与 tags', () => {
    const parsed = QuizV2QuestionCreateSchema.parse({
      ...createBase,
      score: 2.5,
      tags: ['信息安全管理', '简单'],
    })
    expect(parsed.score).toBe(2.5)
    expect(parsed.tags).toEqual(['信息安全管理', '简单'])
  })

  it('创建请求接受 null 分数与空标签', () => {
    const parsed = QuizV2QuestionCreateSchema.parse({ ...createBase, score: null, tags: [] })
    expect(parsed.score).toBeNull()
    expect(parsed.tags).toEqual([])
  })

  it('更新请求仅修改 score/tags 也能通过校验', () => {
    const parsed = QuizV2QuestionUpdateSchema.parse({
      lock_version: 1,
      score: 3,
      tags: ['标签'],
    })
    expect(parsed).toEqual({ lock_version: 1, score: 3, tags: ['标签'] })
  })

  it('分数超出 0-100 或标签超过 10 个时拒绝', () => {
    expect(() => QuizV2QuestionCreateSchema.parse({ ...createBase, score: 101 })).toThrow()
    expect(() => QuizV2QuestionUpdateSchema.parse({
      lock_version: 1,
      tags: Array.from({ length: 11 }, (_, index) => `标签${index}`),
    })).toThrow()
  })
})

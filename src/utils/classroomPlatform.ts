import type { QuestionType } from '@/types/quiz'
import type { ClassroomPlatformSubmissionQuestion } from '@/types/classroom'

export const PLATFORM_QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single_choice: '单选题',
  multiple_choice: '多选题',
  uncertain_choice: '不定项选择题',
  judge: '判断题',
  fill_blank: '填空题',
  essay: '问答题',
  matching: '配对题',
  ordering: '排序题',
}

type PlatformQuestion = Pick<
  ClassroomPlatformSubmissionQuestion,
  'question_type' | 'options' | 'correct_answer'
>

function sortedOptions(options: Record<string, string>) {
  return Object.entries(options || {}).sort(([left], [right]) => left.localeCompare(right))
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item)) : []
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function optionText(options: Record<string, string>, label: string) {
  return options[label] ? `${label}. ${options[label]}` : label
}

function formatChoiceAnswer(
  question: PlatformQuestion,
  value: unknown,
): string {
  const options = question.options || {}
  const labels = question.question_type === 'single_choice' || question.question_type === 'judge'
    ? (typeof value === 'string' && value ? [value] : [])
    : asStringArray(value).flatMap((item) => item.split(',').map((part) => part.trim()).filter(Boolean))
  if (labels.length === 0) return '（未作答）'
  return labels.map((label) => optionText(options, label)).join('；')
}

function formatFillBlank(value: unknown): string {
  const blanks = asStringArray(value)
  if (blanks.length === 0) return '（未作答）'
  return blanks.map((item, index) => `空${index + 1}：${item || '未填'}`).join('；')
}

function formatMatching(question: PlatformQuestion, value: unknown): string {
  const picks = asStringArray(value)
  if (picks.length === 0) return '（未作答）'
  const lefts = sortedOptions(question.options || {})
  return picks.map((pick, index) => `${index + 1}. ${lefts[index]?.[1] || `左项 ${index + 1}`} → ${pick}`).join('；')
}

function formatOrdering(value: unknown): string {
  const items = asStringArray(value)
  if (items.length === 0) return '（未作答）'
  return items.map((item, index) => `${index + 1}. ${item}`).join('；')
}

/** 批改与回看时把平台原生答案结构转成老师可读文本。 */
export function platformAnswerText(question: PlatformQuestion, value: unknown): string {
  if (value === null || value === undefined || value === '') return '（未作答）'
  switch (question.question_type) {
    case 'single_choice':
    case 'judge':
    case 'multiple_choice':
    case 'uncertain_choice':
      return formatChoiceAnswer(question, value)
    case 'fill_blank':
      return formatFillBlank(value)
    case 'essay':
      return String(value)
    case 'matching':
      return formatMatching(question, value)
    case 'ordering':
      return formatOrdering(value)
    default:
      return String(value)
  }
}

export function platformCorrectAnswerText(question: PlatformQuestion): string {
  const correct = question.correct_answer
  if (Array.isArray(correct) && correct.some((item) => Array.isArray(item))) {
    return (correct as string[][]).map((group, index) => `空${index + 1}：${group.join(' / ')}`).join('；')
  }
  return platformAnswerText(question, correct)
}

export function platformOptionSelected(question: PlatformQuestion, value: unknown, label: string): boolean {
  if (typeof value === 'string') return value.split(',').map((item) => item.trim()).includes(label)
  return isStringArray(value) && value.includes(label)
}

export function platformOptionCorrect(question: PlatformQuestion, label: string): boolean {
  if (!['single_choice', 'multiple_choice', 'uncertain_choice', 'judge'].includes(question.question_type)) return false
  return platformOptionSelected(question, question.correct_answer, label)
}

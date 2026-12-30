import { useEffect, useState } from 'react'
import { Drawer, Table, Button, Tag, Space, InputNumber, Progress, Typography, message, Image } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { classroomService } from '@/services/classroom'
import { formatDate } from '@/utils/format'
import { sanitizeHtml } from '@/utils/sanitizeHtml'
import {
  PLATFORM_QUESTION_TYPE_LABELS,
  platformAnswerText,
  platformCorrectAnswerText,
  platformOptionCorrect,
  platformOptionSelected,
} from '@/utils/classroomPlatform'
import type {
  Classroom, ClassroomQuiz, ClassroomSubmission,
  ClassroomPlatformSubmissionQuestion, ClassroomSubmissionQuestion,
  ClassroomSubmissionQuestionItem,
} from '@/types/classroom'
import type { QuestionType } from '@/types/quiz'

const { Text } = Typography

const TYPE_LABELS: Record<string, string> = {
  single: '单选', multiple: '多选', judge: '判断', blank: '填空', short: '简答',
}

function attachmentsOf(sub: ClassroomSubmission, questionId: number) {
  return (sub.attachments || []).filter((item) => item.question_id === questionId)
}

function isPlatformQuestion(question: ClassroomSubmissionQuestionItem): question is ClassroomPlatformSubmissionQuestion {
  return 'question_type' in question
}

interface PlatformQuestionProps {
  question: ClassroomPlatformSubmissionQuestion
  answer: unknown
  score: number | undefined
  onScoreChange: (value: number) => void
}

function PlatformQuestionReview({ question, answer, score, onScoreChange }: PlatformQuestionProps) {
  const options = Object.entries(question.options || {}).sort(([left], [right]) => left.localeCompare(right))
  const isChoice = ['single_choice', 'multiple_choice', 'uncertain_choice', 'judge'].includes(question.question_type)
  return (
    <div style={{ marginBottom: 24, padding: 16, background: '#fafafa', borderRadius: 8 }}>
      <Space style={{ marginBottom: 8 }}>
        <Tag color='purple'>{PLATFORM_QUESTION_TYPE_LABELS[question.question_type as QuestionType]}</Tag>
        <Text type='secondary'>满分 {question.score}</Text>
        <Tag>平台题库</Tag>
      </Space>
      <div style={{ fontWeight: 500, marginBottom: 8 }}>{question.question_text}</div>
      {(question.image_urls || []).length > 0 && (
        <Space wrap style={{ marginBottom: 8 }}>
          {question.image_urls.map((url) => (
            <Image key={url} src={url} alt='题目图片' width={96} style={{ borderRadius: 6 }} />
          ))}
        </Space>
      )}
      {isChoice && (
        <div style={{ marginBottom: 8 }}>
          {options.map(([label, text]) => {
            const correct = platformOptionCorrect(question, label)
            const selected = platformOptionSelected(question, answer, label)
            return (
              <div
                key={label}
                style={{
                  color: correct ? '#52c41a' : '#666',
                  fontWeight: selected ? 600 : 400,
                }}
              >
                {label}. {text}
                {correct && ' ✓'}
                {selected && !correct && '（学生所选）'}
                {selected && correct && '（学生所选）'}
              </div>
            )
          })}
        </div>
      )}
      {!isChoice && (
        <Text type='secondary' style={{ display: 'block', marginBottom: 6 }}>
          标准答案：{platformCorrectAnswerText(question)}
        </Text>
      )}
      <div style={{ marginBottom: 8 }}>
        <Text type='secondary' style={{ display: 'block', marginBottom: 4 }}>学生答案：</Text>
        <div style={{ whiteSpace: 'pre-wrap' }}>{platformAnswerText(question, answer)}</div>
      </div>
      {question.explanation && (
        <Text type='secondary' style={{ display: 'block', marginBottom: 8 }}>
          解析：{question.explanation}
        </Text>
      )}
      <Space>
        <span>给分：</span>
        <InputNumber
          min={0}
          max={question.score}
          step={0.5}
          precision={2}
          value={score ?? (question.question_type === 'essay' ? 0 : undefined)}
          onChange={(value) => onScoreChange(value ?? 0)}
        />
        <Text type='secondary'>/ {question.score}</Text>
      </Space>
    </div>
  )
}

interface Props {
  classroom: Classroom
  quiz: ClassroomQuiz
  onClose: () => void
}

export default function GradingDrawer({ classroom, quiz, onClose }: Props) {
  const [questions, setQuestions] = useState<ClassroomSubmissionQuestionItem[]>([])
  const [questionSource, setQuestionSource] = useState<ClassroomQuiz['question_source']>('classroom')
  const [submissions, setSubmissions] = useState<ClassroomSubmission[]>([])
  const [detail, setDetail] = useState<ClassroomSubmission | null>(null)
  const [scores, setScores] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [progress, setProgress] = useState({ submitted: 0, total: 0, remaining: 0 })

  const load = () => {
    classroomService.listSubmissions(classroom.id, quiz.id)
      .then(({ question_source, questions, submissions }) => {
        setQuestionSource(question_source)
        setQuestions(questions)
        setSubmissions(submissions)
        setProgress({
          submitted: quiz.submitted_count,
          total: quiz.student_count,
          remaining: 0,
        })
      })
      .finally(() => setLoading(false))
  }
  useEffect(load, [quiz.id])

  // 实时进度轮询（进行中的测验）
  useEffect(() => {
    if (quiz.status !== 'ongoing') return
    const timer = setInterval(async () => {
      try {
        const p = await classroomService.quizProgress(classroom.id, quiz.id)
        setProgress({ submitted: p.submitted_count, total: p.student_count, remaining: p.remaining_seconds })
      } catch { /* 忽略轮询错误 */ }
    }, 15000)
    return () => clearInterval(timer)
  }, [quiz.id, quiz.status])

  const openDetail = (sub: ClassroomSubmission) => {
    setDetail(sub)
    setScores(sub.manual_scores || {})
  }

  const saveReview = async (approve: boolean) => {
    if (!detail) return
    await classroomService.reviewSubmission(classroom.id, quiz.id, detail.id, {
      manual_scores: scores, approve,
    })
    message.success(approve ? '已批改放行，学生可见分数' : '批改已暂存')
    setDetail(null)
    load()
  }

  const autoTotal = (sub: ClassroomSubmission) =>
    Number((sub.total_score - sub.manual_score).toFixed(2))

  const columns: ColumnsType<ClassroomSubmission> = [
    { title: '学生', dataIndex: 'student_name', width: 120 },
    {
      title: '客观题', width: 80,
      render: (_, r) => autoTotal(r),
    },
    {
      title: '人工给分', width: 90,
      render: (_, r) => r.manual_score,
    },
    {
      title: '总分', width: 80,
      render: (_, r) => <Text strong>{r.total_score}</Text>,
    },
    {
      title: '状态', dataIndex: 'status', width: 90,
      render: (v: string) => v === 'approved' ? <Tag color='green'>已放行</Tag> : <Tag color='orange'>待批改</Tag>,
    },
    { title: '交卷时间', dataIndex: 'submitted_at', width: 160, render: (t: string) => formatDate(t) },
    {
      title: '操作', width: 80,
      render: (_, r) => <Button type='link' size='small' onClick={() => openDetail(r)}>批改</Button>,
    },
  ]

  return (
    <Drawer
      title={`批改 · ${quiz.title}${questionSource === 'platform' ? '（平台题库）' : ''}`}
      open
      onClose={onClose}
      width={760}
      destroyOnClose
    >
      {quiz.status === 'ongoing' && (
        <div style={{ marginBottom: 16 }}>
          <Progress
            percent={progress.total ? Math.round((progress.submitted / progress.total) * 100) : 0}
            format={() => `已交 ${progress.submitted} / ${progress.total}`}
          />
          <Text type='secondary'>
            剩余时间 {Math.floor(progress.remaining / 60)} 分 {progress.remaining % 60} 秒（15 秒自动刷新）
          </Text>
        </div>
      )}

      <Table rowKey='id' columns={columns} dataSource={submissions} loading={loading} pagination={false} size='small' />

      <Drawer
        title={`阅卷 · ${detail?.student_name ?? ''}`}
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        width={680}
        destroyOnClose
      >
        {detail && questions.map((question) => {
          const key = String(question.id)
          if (isPlatformQuestion(question)) {
            return (
              <PlatformQuestionReview
                key={question.id}
                question={question}
                answer={detail.answers[key]}
                score={scores[key]}
                onScoreChange={(value) => setScores({ ...scores, [key]: value })}
              />
            )
          }
          const q: ClassroomSubmissionQuestion = question
          const studentAnswer = String(detail.answers[key] ?? '')
          const autoScored = ['single', 'multiple', 'judge', 'blank'].includes(q.type)
          const questionAttachments = attachmentsOf(detail, q.id)
          return (
            <div key={q.id} style={{ marginBottom: 24, padding: 16, background: '#fafafa', borderRadius: 8 }}>
              <Space style={{ marginBottom: 8 }}>
                <Tag>{TYPE_LABELS[q.type]}</Tag>
                <Text type='secondary'>满分 {q.score}</Text>
              </Space>
              <div style={{ fontWeight: 500, marginBottom: 8 }}>{q.stem}</div>
              {q.options && (
                <div style={{ marginBottom: 8 }}>
                  {q.options.map((opt, i) => (
                    <div key={i} style={{ color: q.answer?.includes(String(i)) ? '#52c41a' : '#666' }}>
                      {String.fromCharCode(65 + i)}. {opt} {q.answer?.includes(String(i)) && '✓'}
                    </div>
                  ))}
                </div>
              )}
              {q.answer && <Text type='secondary' style={{ display: 'block', marginBottom: 4 }}>标准答案：{q.answer}</Text>}
              {q.type === 'short' ? (
                <>
                  <Text style={{ display: 'block', marginBottom: 4 }}>学生答案：</Text>
                  {/* 服务端已按标签白名单消毒；此处渲染 ql-editor 风格富文本 */}
                  <div
                    className='ql-editor'
                    style={{
                      padding: '8px 12px', marginBottom: 8, background: '#fff',
                      border: '1px solid #f0f0f0', borderRadius: 6,
                      fontSize: 14, lineHeight: 1.6, overflowX: 'auto',
                    }}
                  >
                    <style>{`.ql-editor img { max-width: 100%; }`}</style>
                    <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(studentAnswer) || '<p>（未作答）</p>' }} />
                  </div>
                </>
              ) : (
                <Text style={{ display: 'block', marginBottom: 8 }}>学生答案：{studentAnswer || '（未作答）'}</Text>
              )}
              {questionAttachments.length > 0 && (
                <div style={{ marginBottom: 8 }}>
                  <Text type='secondary' style={{ display: 'block', marginBottom: 4 }}>
                    附件（{questionAttachments.length}）
                  </Text>
                  <Space wrap size={8}>
                    {questionAttachments.map((item) =>
                      item.kind === 'image' ? (
                        <Image
                          key={item.id}
                          src={item.url}
                          alt={item.filename}
                          width={72}
                          height={72}
                          style={{ objectFit: 'cover', borderRadius: 6 }}
                        />
                      ) : (
                        <Button
                          key={item.id}
                          size='small'
                          href={item.url}
                          target='_blank'
                          download={item.filename}
                        >
                          {item.kind === 'archive' ? '🗜' : '📄'} {item.filename}
                        </Button>
                      ),
                    )}
                  </Space>
                </div>
              )}
              <Space>
                <span>给分：</span>
                <InputNumber
                  min={0} max={q.score}
                  value={scores[key] ?? (autoScored ? undefined : 0)}
                  onChange={(v) => setScores({ ...scores, [key]: v ?? 0 })}
                  disabled={false}
                />
                <Text type='secondary'>/ {q.score}</Text>
              </Space>
            </div>
          )
        })}
        {detail && (
          <Space>
            <Button onClick={() => saveReview(false)}>暂存</Button>
            <Button type='primary' onClick={() => saveReview(true)}>批改并放行分数</Button>
          </Space>
        )}
      </Drawer>
    </Drawer>
  )
}

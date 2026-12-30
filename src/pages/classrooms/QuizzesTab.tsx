import { useEffect, useState } from 'react'
import { Table, Button, Tag, Space, Modal, Form, Input, InputNumber, Select, Segmented, Typography, message } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { usePagination } from '@/hooks/usePagination'
import { classroomService } from '@/services/classroom'
import { formatDate } from '@/utils/format'
import { PLATFORM_QUESTION_TYPE_LABELS } from '@/utils/classroomPlatform'
import GradingDrawer from './GradingDrawer'
import PlatformQuestionPicker from './PlatformQuestionPicker'
import type {
  Classroom, ClassroomPlatformQuestion, ClassroomQuestion, ClassroomQuiz,
} from '@/types/classroom'

const { Text } = Typography

interface QuizForm {
  title: string
  duration_minutes: number
  question_source: 'classroom' | 'platform'
  question_ids?: number[]
}

export default function QuizzesTab({ classroom }: { classroom: Classroom }) {
  const [quizzes, setQuizzes] = useState<ClassroomQuiz[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [grading, setGrading] = useState<ClassroomQuiz | null>(null)
  const [platformSelected, setPlatformSelected] = useState<Record<number, ClassroomPlatformQuestion>>({})
  const [form] = Form.useForm<QuizForm>()
  const questionSource = Form.useWatch('question_source', form)

  // 已发布随堂题目（选题用）
  const [questions, setQuestions] = useState<ClassroomQuestion[]>([])
  const { data: qData } = usePagination(
    (page) => classroomService.listQuestions(classroom.id, { status: 'published', ...page }),
    [classroom.id],
  )
  useEffect(() => { if (qData) setQuestions(qData.items) }, [qData])

  const load = () => {
    classroomService.listQuizzes(classroom.id)
      .then(setQuizzes)
      .finally(() => setLoading(false))
  }
  useEffect(load, [classroom.id])

  const openCreate = () => {
    form.resetFields()
    form.setFieldsValue({ duration_minutes: 20, question_source: 'classroom' })
    setPlatformSelected({})
    setCreateOpen(true)
  }

  const create = async () => {
    const values = await form.validateFields()
    const platformIds = Object.keys(platformSelected).map(Number)
    if (values.question_source === 'platform' && platformIds.length === 0) {
      message.warning('请先从平台题库选择题目')
      return
    }
    const payload = values.question_source === 'platform'
      ? {
          title: values.title,
          duration_minutes: values.duration_minutes,
          question_source: 'platform' as const,
          question_ids: platformIds,
        }
      : {
          title: values.title,
          duration_minutes: values.duration_minutes,
          question_source: 'classroom' as const,
          question_ids: values.question_ids || [],
        }
    await classroomService.createQuiz(classroom.id, payload)
    message.success('测验已发起，学生端立即可见')
    setCreateOpen(false)
    setPickerOpen(false)
    setPlatformSelected({})
    load()
  }

  const end = async (quizId: number) => {
    await classroomService.endQuiz(classroom.id, quizId)
    message.success('测验已结束')
    load()
  }

  const selectedPlatformQuestions = Object.values(platformSelected)

  const columns: ColumnsType<ClassroomQuiz> = [
    { title: '测验', dataIndex: 'title', ellipsis: true },
    {
      title: '来源',
      dataIndex: 'question_source',
      width: 96,
      render: (value: ClassroomQuiz['question_source']) => (
        value === 'platform' ? <Tag color='purple'>平台题库</Tag> : <Tag>随堂题库</Tag>
      ),
    },
    { title: '限时', dataIndex: 'duration_minutes', width: 80, render: (v: number) => `${v} 分钟` },
    { title: '题数', dataIndex: 'question_count', width: 70, align: 'center' },
    {
      title: '交卷', width: 110,
      render: (_, r) => `${r.submitted_count} / ${r.student_count}`,
    },
    {
      title: '状态', dataIndex: 'status', width: 90,
      render: (v: string) => v === 'ongoing' ? <Tag color='orange'>进行中</Tag> : <Tag color='blue'>已结束</Tag>,
    },
    { title: '开始时间', dataIndex: 'started_at', width: 170, render: (t: string) => formatDate(t) },
    {
      title: '操作', width: 180,
      render: (_, r) => (
        <Space size={4}>
          <Button type='link' size='small' onClick={() => setGrading(r)}>批改</Button>
          {r.status === 'ongoing' && (
            <Button type='link' size='small' danger onClick={() => end(r.id)}>结束</Button>
          )}
        </Space>
      ),
    },
  ]

  return (
    <>
      <Button type='primary' icon={<PlusOutlined />} style={{ marginBottom: 16 }} onClick={openCreate}>
        发起限时测验
      </Button>
      <Table rowKey='id' columns={columns} dataSource={quizzes} loading={loading} pagination={false} />

      <Modal
        title='发起限时测验' open={createOpen} onOk={create}
        onCancel={() => { setPickerOpen(false); setCreateOpen(false) }} destroyOnClose width={640}
      >
        <Form form={form} layout='vertical' style={{ marginTop: 16 }}>
          <Form.Item name='title' label='测验标题' rules={[{ required: true, message: '请输入标题' }]}>
            <Input placeholder='如：第 3 讲随堂测验' maxLength={128} />
          </Form.Item>
          <Form.Item name='duration_minutes' label='限时（分钟）' rules={[{ required: true }]}>
            <InputNumber min={1} max={180} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name='question_source' label='组卷来源' rules={[{ required: true }]}>
            <Segmented<QuizForm['question_source']>
              options={[
                { label: '随堂题库', value: 'classroom' },
                { label: '平台题库', value: 'platform' },
              ]}
            />
          </Form.Item>

          {questionSource === 'platform' ? (
            <Form.Item label='平台题库题目' required>
              <Space direction='vertical' size={10} style={{ width: '100%' }}>
                <Button icon={<PlusOutlined />} onClick={() => setPickerOpen(true)}>
                  {selectedPlatformQuestions.length > 0 ? '调整已选题目' : '从平台题库组卷'}
                </Button>
                {selectedPlatformQuestions.length > 0 ? (
                  <Space wrap size={[6, 6]}>
                    {selectedPlatformQuestions.slice(0, 6).map((item) => (
                      <Tag
                        key={item.id}
                        closable
                        onClose={() => {
                          const next = { ...platformSelected }
                          delete next[item.id]
                          setPlatformSelected(next)
                        }}
                      >
                        {PLATFORM_QUESTION_TYPE_LABELS[item.question_type]} · {item.question_text.slice(0, 24)}
                        {item.question_text.length > 24 ? '…' : ''}
                      </Tag>
                    ))}
                    {selectedPlatformQuestions.length > 6 && (
                      <Tag>另有 {selectedPlatformQuestions.length - 6} 题</Tag>
                    )}
                  </Space>
                ) : (
                  <Text type='secondary'>尚未选择题目</Text>
                )}
                <Text type='secondary'>
                  已选 {selectedPlatformQuestions.length} 题。可跨平台题库、跨筛选选择，确认后会按所选平台题生成该场测验的题目快照。
                </Text>
              </Space>
            </Form.Item>
          ) : (
            <Form.Item
              name='question_ids' label='选择题目（仅已发布）'
              rules={[{ required: true, message: '请选择题目' }]}
            >
              <Select
                mode='multiple'
                placeholder='选择题目'
                optionFilterProp='label'
                options={questions.map((q) => ({
                  label: `[${q.type}] ${q.stem.slice(0, 30)}…（${q.score}分）`,
                  value: q.id,
                }))}
              />
            </Form.Item>
          )}
        </Form>
      </Modal>

      <PlatformQuestionPicker
        open={pickerOpen}
        selected={platformSelected}
        onChange={setPlatformSelected}
        onClose={() => setPickerOpen(false)}
      />

      {grading && (
        <GradingDrawer classroom={classroom} quiz={grading} onClose={() => { setGrading(null); load() }} />
      )}
    </>
  )
}

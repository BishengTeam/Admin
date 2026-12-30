import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Input, Modal, Select, Space, Table, Tag, Typography, message } from 'antd'
import type { ColumnsType, TableRowSelection } from 'antd/es/table/interface'
import { classroomService } from '@/services/classroom'
import { PLATFORM_QUESTION_TYPE_LABELS } from '@/utils/classroomPlatform'
import type {
  ClassroomPlatformLibrary, ClassroomPlatformQuestion, ClassroomPlatformTree,
} from '@/types/classroom'
import type { QuestionType } from '@/types/quiz'

const { Text } = Typography

interface Props {
  open: boolean
  selected: Record<number, ClassroomPlatformQuestion>
  onChange: (next: Record<number, ClassroomPlatformQuestion>) => void
  onClose: () => void
}

export default function PlatformQuestionPicker({ open, selected, onChange, onClose }: Props) {
  const [libraries, setLibraries] = useState<ClassroomPlatformLibrary[]>([])
  const [libraryId, setLibraryId] = useState<number>()
  const [tree, setTree] = useState<ClassroomPlatformTree | null>(null)
  const [moduleId, setModuleId] = useState<number>()
  const [knowledgePointId, setKnowledgePointId] = useState<number>()
  const [questionType, setQuestionType] = useState<QuestionType>()
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [items, setItems] = useState<ClassroomPlatformQuestion[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLibraries([])
    setPage(1)
    setModuleId(undefined)
    setKnowledgePointId(undefined)
    setQuestionType(undefined)
    setKeywordInput('')
    setKeyword('')
    classroomService.listPlatformLibraries()
      .then((rows) => {
        if (cancelled) return
        setLibraries(rows)
        setLibraryId((current) => rows.some((row) => row.id === current) ? current : rows[0]?.id)
        if (rows.length === 0) message.info('当前没有可用于课堂组卷的已发布平台题库')
      })
      .catch((error) => {
        if (!cancelled) message.error(error instanceof Error ? error.message : '加载平台题库失败')
      })
    return () => { cancelled = true }
  }, [open])

  useEffect(() => {
    if (!open || !libraryId) { setTree(null); return }
    let cancelled = false
    classroomService.getPlatformLibraryTree(libraryId)
      .then((result) => { if (!cancelled) setTree(result) })
      .catch((error) => {
        if (!cancelled) {
          setTree(null)
          message.error(error instanceof Error ? error.message : '加载题库分类失败')
        }
      })
    return () => { cancelled = true }
  }, [open, libraryId])

  useEffect(() => {
    if (!open || !libraryId) { setItems([]); setTotal(0); setLoading(false); return }
    let cancelled = false
    setLoading(true)
    classroomService.listPlatformQuestions({
      library_id: libraryId,
      module_id: moduleId,
      knowledge_point_id: knowledgePointId,
      question_type: questionType,
      keyword: keyword || undefined,
      page,
      page_size: pageSize,
    }).then((result) => {
      if (cancelled) return
      setItems(result.items)
      setTotal(result.total)
    }).catch((error) => {
      if (!cancelled) {
        setItems([])
        setTotal(0)
        message.error(error instanceof Error ? error.message : '加载平台题目失败')
      }
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [open, libraryId, moduleId, knowledgePointId, questionType, keyword, page, pageSize])

  const pointOptions = useMemo(
    () => (tree?.knowledge_points || [])
      .filter((item) => !moduleId || item.module_id === moduleId)
      .map((item) => ({ label: item.name, value: item.id })),
    [tree, moduleId],
  )

  const selectedKeys = useMemo(
    () => Object.keys(selected).map((key) => Number(key)),
    [selected],
  )

  const setRowSelected = (record: ClassroomPlatformQuestion, checked: boolean) => {
    const next = { ...selected }
    if (checked) next[record.id] = record
    else delete next[record.id]
    onChange(next)
  }

  const rowSelection: TableRowSelection<ClassroomPlatformQuestion> = {
    selectedRowKeys: selectedKeys,
    preserveSelectedRowKeys: true,
    onSelect: (record, checked) => setRowSelected(record, checked),
    onSelectAll: (checked, _selectedRows, changeRows) => {
      const next = { ...selected }
      changeRows.forEach((row) => {
        if (!row) return
        if (checked) next[row.id] = row
        else delete next[row.id]
      })
      onChange(next)
    },
  }

  const columns: ColumnsType<ClassroomPlatformQuestion> = [
    {
      title: '题型',
      dataIndex: 'question_type',
      width: 112,
      render: (value: QuestionType) => <Tag>{PLATFORM_QUESTION_TYPE_LABELS[value]}</Tag>,
    },
    {
      title: '题干',
      dataIndex: 'question_text',
      ellipsis: true,
      render: (value: string, row) => (
        <Space size={6}>
          <span title={value}>{value}</span>
          {row.image_urls?.length > 0 && <Tag color='blue'>含图</Tag>}
        </Space>
      ),
    },
    {
      title: '分值',
      dataIndex: 'score',
      width: 76,
      align: 'right',
      render: (value: number | null) => value ?? 1,
    },
  ]

  const moduleOptions = (tree?.modules || []).map((item) => ({ label: item.name, value: item.id }))
  const typeOptions = (Object.keys(PLATFORM_QUESTION_TYPE_LABELS) as QuestionType[])
    .map((value) => ({ label: PLATFORM_QUESTION_TYPE_LABELS[value], value }))

  return (
    <Modal
      title='从平台题库组卷'
      open={open}
      onCancel={onClose}
      width={980}
      destroyOnClose
      styles={{ body: { paddingTop: 12 } }}
      footer={(
        <Space>
          <Button
            disabled={selectedKeys.length === 0}
            onClick={() => onChange({})}
          >
            清空已选
          </Button>
          <Button type='primary' onClick={onClose}>完成选题（{selectedKeys.length}）</Button>
        </Space>
      )}
    >
      <Alert
        type='info'
        showIcon
        style={{ marginBottom: 12 }}
        message='只能选择已发布平台题库中当前可用的题目；切换题库或筛选条件后，已勾选的题目会保留。'
      />
      <Space wrap style={{ marginBottom: 12 }}>
        <Select
          style={{ width: 220 }}
          placeholder='选择题库'
          value={libraryId}
          options={libraries.map((item) => ({
            label: `${item.name}（${item.question_count} 题）`,
            value: item.id,
          }))}
          onChange={(value) => {
            setLibraryId(value)
            setModuleId(undefined)
            setKnowledgePointId(undefined)
            setPage(1)
          }}
        />
        <Select
          allowClear
          style={{ width: 170 }}
          placeholder='模块'
          value={moduleId}
          options={moduleOptions}
          onChange={(value) => {
            setModuleId(value)
            setKnowledgePointId(undefined)
            setPage(1)
          }}
        />
        <Select
          allowClear
          style={{ width: 180 }}
          placeholder='知识点'
          value={knowledgePointId}
          options={pointOptions}
          onChange={(value) => { setKnowledgePointId(value); setPage(1) }}
        />
        <Select
          allowClear
          style={{ width: 150 }}
          placeholder='题型'
          value={questionType}
          options={typeOptions}
          onChange={(value) => { setQuestionType(value); setPage(1) }}
        />
        <Input.Search
          allowClear
          style={{ width: 220 }}
          placeholder='搜索题干关键词'
          value={keywordInput}
          onChange={(event) => {
            const value = event.target.value
            setKeywordInput(value)
            if (!value) {
              setKeyword('')
              setPage(1)
            }
          }}
          onSearch={(value) => { setKeyword(value.trim()); setPage(1) }}
        />
      </Space>
      <Table<ClassroomPlatformQuestion>
        rowKey='id'
        size='small'
        loading={loading}
        columns={columns}
        dataSource={items}
        rowSelection={rowSelection}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          showTotal: (count) => `共 ${count} 题`,
          onChange: (nextPage, nextPageSize) => {
            setPage(nextPage)
            if (nextPageSize !== pageSize) {
              setPageSize(nextPageSize)
              setPage(1)
            }
          },
        }}
      />
      {selectedKeys.length > 0 && (
        <Text type='secondary'>已跨题库/跨筛选选择 {selectedKeys.length} 题，确认后带入本场测验。</Text>
      )}
    </Modal>
  )
}

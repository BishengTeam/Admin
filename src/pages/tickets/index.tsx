import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Image, Modal, Select, Space, Table, Tabs, Tag, Typography, message } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { PageContainer } from '@/components/PageContainer'
import { usePermission } from '@/hooks/usePermission'
import { usePagination } from '@/hooks/usePagination'
import { ticketService } from '@/services/tickets'
import { parseQuizFeedbackQuestionId, parseTicketImages, stripTicketImageLine } from '@/utils/tickets'
import { formatDate } from '@/utils/format'
import type { Ticket, TicketAssignee, TicketStatus } from '@/types/ticket'

const { Paragraph, Text } = Typography

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')

function resolveMediaUrl(url: string): string {
  return `${API_BASE_URL}${url}`
}

const STATUS_CONFIG: Record<string, { text: string; color: string }> = {
  waiting_manual: { text: '待处理', color: 'orange' },
  processing: { text: '处理中', color: 'blue' },
  resolved: { text: '已解决', color: 'green' },
}

const isTicketStatus = (value: string): value is TicketStatus =>
  value === 'waiting_manual' || value === 'processing' || value === 'resolved'

interface TicketManagementProps {
  /** all = 客服工单（全部）；mine = 我的反馈（仅分配给当前管理员） */
  mode?: 'all' | 'mine'
}

export default function TicketManagement({ mode = 'all' }: TicketManagementProps) {
  const mineOnly = mode === 'mine'
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const canAccessQuiz = usePermission('quiz:list')
  const canManageTickets = usePermission('user:list')
  const canAssign = !mineOnly && canManageTickets
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [detail, setDetail] = useState<Ticket | null>(null)
  const [updating, setUpdating] = useState<number | null>(null)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [batchUpdating, setBatchUpdating] = useState<TicketStatus | null>(null)
  const [assignees, setAssignees] = useState<TicketAssignee[]>([])
  const [assignTarget, setAssignTarget] = useState<Ticket | null>(null)
  const [assignValue, setAssignValue] = useState<number | null>(null)
  const [assigning, setAssigning] = useState(false)
  const detailImages = detail ? parseTicketImages(detail.content) : []
  const searchKey = searchParams.toString()

  const { data, loading, pagination, refresh } = usePagination(
    (page) => mineOnly
      ? ticketService.mine({ status: statusFilter || undefined, ...page })
      : ticketService.list({ status: statusFilter || undefined, ...page }),
    [statusFilter, mineOnly],
  )

  useEffect(() => {
    if (!canAssign) return
    let cancelled = false
    ticketService.assignees()
      .then(list => {
        if (!cancelled) setAssignees(list)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [canAssign])

  // 从站内通知点进来时，按 ticket_id 打开对应工单详情。
  useEffect(() => {
    const ticketId = Number(new URLSearchParams(searchKey).get('ticket_id'))
    if (!Number.isSafeInteger(ticketId) || ticketId <= 0) return
    let cancelled = false
    ticketService.get(ticketId)
      .then(ticket => {
        if (!cancelled) setDetail(ticket)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [searchKey])

  const closeDetail = () => {
    setDetail(null)
    const next = new URLSearchParams(searchKey)
    if (next.has('ticket_id')) {
      next.delete('ticket_id')
      setSearchParams(next, { replace: true })
    }
  }

  const updateStatus = async (ticket: Ticket, status: TicketStatus) => {
    if (updating !== null) return
    setUpdating(ticket.id)
    try {
      await ticketService.update(ticket.id, { status })
      message.success(`工单 #${ticket.id} 已标记为「${STATUS_CONFIG[status]?.text ?? status}」`)
      if (detail?.id === ticket.id) closeDetail()
      refresh()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '更新失败，请重试')
    } finally {
      setUpdating(null)
    }
  }

  const batchUpdateStatus = (status: TicketStatus) => {
    if (selectedIds.length === 0 || batchUpdating !== null) return
    const label = STATUS_CONFIG[status]?.text ?? status
    const ids = selectedIds
    Modal.confirm({
      title: `批量标记 ${ids.length} 条工单为「${label}」？`,
      content: '仅对当前页勾选的工单生效；已是目标状态的工单会自动跳过。',
      okText: '确认更新',
      cancelText: '取消',
      onOk: async () => {
        setBatchUpdating(status)
        try {
          const result = await ticketService.batchUpdateStatus(ids, status)
          message.success(`已更新 ${result.updated} 条，跳过 ${result.skipped} 条`)
          setSelectedIds([])
          if (detail && ids.includes(detail.id)) closeDetail()
          refresh()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '批量更新失败，请重试')
        } finally {
          setBatchUpdating(null)
        }
      },
    })
  }

  const locateFeedbackQuestion = async (ticket: Ticket) => {
    const questionId = parseQuizFeedbackQuestionId(ticket.content)
    if (updating !== null || !questionId) return
    setUpdating(ticket.id)
    try {
      if (ticket.status !== 'processing') {
        await ticketService.update(ticket.id, { status: 'processing' })
      }
      message.success(`工单 #${ticket.id} 已标记为处理中，正在定位题目 #${questionId}`)
      if (detail?.id === ticket.id) closeDetail()
      navigate(`/admin/quiz/questions?tab=content&question_id=${questionId}&include_deleted=true`)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '更新失败，请重试')
    } finally {
      setUpdating(null)
    }
  }

  const openAssign = (ticket: Ticket) => {
    if (!canAssign) return
    setDetail(null)
    setAssignValue(ticket.assigned_admin_id ?? null)
    setAssignTarget(ticket)
  }

  const submitAssign = async () => {
    if (!assignTarget || assigning) return
    setAssigning(true)
    try {
      await ticketService.update(assignTarget.id, { assigned_admin_id: assignValue })
      message.success(assignValue === null ? '已改为未分配' : '已指定处理人')
      setAssignTarget(null)
      refresh()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '指派失败，请重试')
    } finally {
      setAssigning(false)
    }
  }

  const assignOptions = assignees.map(item => ({ value: item.id, label: item.display_name }))
  if (assignTarget?.assigned_admin_id != null && !assignees.some(item => item.id === assignTarget.assigned_admin_id)) {
    assignOptions.push({
      value: assignTarget.assigned_admin_id,
      label: assignTarget.assigned_admin_name ?? `管理员 #${assignTarget.assigned_admin_id}`,
    })
  }

  const columns: ColumnsType<Ticket> = [
    { title: 'ID', dataIndex: 'id', width: 80 },
    {
      title: '用户昵称',
      dataIndex: 'user_nickname',
      width: 140,
      ellipsis: true,
      render: (value: string | null | undefined, record: Ticket) => value || `用户 ${record.user_id}`,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 110,
      render: (value: string) => {
        const config = STATUS_CONFIG[value]
        return <Tag color={config?.color}>{config?.text ?? value}</Tag>
      },
    },
    ...(canAssign ? [{
      title: '处理人',
      dataIndex: 'assigned_admin_name',
      width: 120,
      render: (value: string | null | undefined, record: Ticket) => (
        value || (record.assigned_admin_id != null
          ? `管理员 #${record.assigned_admin_id}`
          : <Text type="secondary">未分配</Text>)
      ),
    }] : []),
    {
      title: '内容',
      dataIndex: 'content',
      ellipsis: true,
      render: (value: string | null) => stripTicketImageLine(value) || '-',
    },
    { title: '创建时间', dataIndex: 'created_at', width: 180, render: (value: string) => formatDate(value) },
    { title: '更新时间', dataIndex: 'updated_at', width: 180, render: (value: string) => formatDate(value) },
    {
      title: '操作',
      key: 'actions',
      width: 300,
      render: (_, record) => (
        <Space>
          <a onClick={() => setDetail(record)}>查看</a>
          {canAccessQuiz && record.status !== 'resolved' && parseQuizFeedbackQuestionId(record.content) !== null && (
            <a onClick={() => void locateFeedbackQuestion(record)}>
              {updating === record.id ? '跳转中…' : '处理'}
            </a>
          )}
          {canAssign && (
            <a onClick={() => openAssign(record)}>改派</a>
          )}
          {record.status !== 'processing' && (
            <a onClick={() => void updateStatus(record, 'processing')}>标记处理中</a>
          )}
          {record.status !== 'resolved' && (
            <a onClick={() => void updateStatus(record, 'resolved')}>标记已解决</a>
          )}
        </Space>
      ),
    },
  ]

  return (
    <PageContainer title={mineOnly ? '我的反馈' : '客服工单'}>
      <Tabs
        activeKey={statusFilter}
        onChange={key => {
          setStatusFilter(key)
          setSelectedIds([])
        }}
        items={[
          { key: '', label: '全部' },
          { key: 'waiting_manual', label: '待处理' },
          { key: 'processing', label: '处理中' },
          { key: 'resolved', label: '已解决' },
        ]}
        style={{ marginBottom: 8 }}
      />
      <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
        {mineOnly
          ? '分配给自己的题目反馈/工单会显示在这里。题目反馈由题目上传人自动接收；处理后请标记已解决。'
          : '学生在练习页提交的「题目纠错」会以【题目反馈】开头进入这里，并按题目上传人自动指派处理人；管理员可点「改派」调整。点「处理」会自动标记处理中并跳转到对应题目，修正后请标记已解决，形成处理闭环。'}
      </Text>
      {!mineOnly && (
        <Space style={{ marginBottom: 12 }}>
          <Text type="secondary">已选 {selectedIds.length} 条</Text>
          <Button
            size="small"
            disabled={selectedIds.length === 0}
            loading={batchUpdating === 'processing'}
            onClick={() => batchUpdateStatus('processing')}
          >
            批量标记处理中
          </Button>
          <Button
            size="small"
            type="primary"
            disabled={selectedIds.length === 0}
            loading={batchUpdating === 'resolved'}
            onClick={() => batchUpdateStatus('resolved')}
          >
            批量标记已解决
          </Button>
          {selectedIds.length > 0 && (
            <Button size="small" type="link" onClick={() => setSelectedIds([])}>
              取消选择
            </Button>
          )}
        </Space>
      )}
      <Table
        rowKey="id"
        columns={columns}
        dataSource={data?.items ?? []}
        loading={loading}
        pagination={pagination}
        rowSelection={mineOnly ? undefined : {
          selectedRowKeys: selectedIds,
          onChange: keys => setSelectedIds(keys as number[]),
        }}
        onChange={() => setSelectedIds([])}
      />

      <Modal
        title={`工单 #${detail?.id ?? ''}`}
        open={detail !== null}
        footer={null}
        onCancel={closeDetail}
        width={720}
      >
        {detail && (
          <Space direction="vertical" size={12} style={{ width: '100%', marginTop: 12 }}>
            <Space size={8}>
              <Tag color={STATUS_CONFIG[detail.status]?.color}>
                {STATUS_CONFIG[detail.status]?.text ?? detail.status}
              </Tag>
              <Text type="secondary">用户：{detail.user_nickname || `用户 ${detail.user_id}`}</Text>
              {detail.assigned_admin_id != null && (
                <Text type="secondary">
                  处理人：{detail.assigned_admin_name ?? `管理员 #${detail.assigned_admin_id}`}
                </Text>
              )}
              {detail.assigned_admin_id == null && (
                <Text type="secondary">处理人：未分配</Text>
              )}
              {detail.teacher_id !== null && <Text type="secondary">历史处理人 ID：{detail.teacher_id}</Text>}
            </Space>
            <Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
              {stripTicketImageLine(detail.content) || '（无内容）'}
            </Paragraph>
            {detailImages.length > 0 && (
              <Image.PreviewGroup>
                <Space size={8} wrap>
                  {detailImages.map(url => (
                    <Image
                      key={url}
                      width={80}
                      height={80}
                      src={resolveMediaUrl(url)}
                      style={{ objectFit: 'cover', borderRadius: 8 }}
                    />
                  ))}
                </Space>
              </Image.PreviewGroup>
            )}
            <Space>
              <Text type="secondary">创建：{formatDate(detail.created_at)}</Text>
              <Text type="secondary">更新：{formatDate(detail.updated_at)}</Text>
            </Space>
            {isTicketStatus(detail.status) && detail.status !== 'resolved' && (
              <Space>
                {canAccessQuiz && parseQuizFeedbackQuestionId(detail.content) !== null && (
                  <a onClick={() => void locateFeedbackQuestion(detail)}>
                    {updating === detail.id ? '跳转中…' : `处理并定位题目 #${parseQuizFeedbackQuestionId(detail.content)}`}
                  </a>
                )}
                {canAssign && (
                  <a onClick={() => openAssign(detail)}>改派处理人</a>
                )}
                {detail.status !== 'processing' && (
                  <a onClick={() => void updateStatus(detail, 'processing')}>标记处理中</a>
                )}
                <a onClick={() => void updateStatus(detail, 'resolved')}>标记已解决</a>
              </Space>
            )}
          </Space>
        )}
      </Modal>

      <Modal
        title={`指定处理人 · 工单 #${assignTarget?.id ?? ''}`}
        open={assignTarget !== null}
        okText="确认指派"
        cancelText="取消"
        confirmLoading={assigning}
        onOk={() => void submitAssign()}
        onCancel={() => setAssignTarget(null)}
      >
        <Space direction="vertical" size={12} style={{ width: '100%', marginTop: 8 }}>
          <Text type="secondary">
            选择管理员后，对方会在后台顶栏收到未读通知；清空则改为未分配。
          </Text>
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ width: '100%' }}
            placeholder="选择处理人"
            value={assignValue ?? undefined}
            options={assignOptions}
            onChange={value => setAssignValue(value ?? null)}
          />
        </Space>
      </Modal>
    </PageContainer>
  )
}

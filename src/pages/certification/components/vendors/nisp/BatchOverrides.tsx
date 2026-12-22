import { useEffect, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import {
  Alert,
  Button,
  Checkbox,
  Col,
  DatePicker,
  Descriptions,
  Divider,
  Drawer,
  Dropdown,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useNavigate } from 'react-router-dom'
import {
  DownOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import { usePagination } from '@/hooks/usePagination'
import { ConsultationGroupDialog } from '@/components/ConsultationGroupDialog'
import { certProductService } from '@/services/certProduct'
import { nispService } from '@/services/nisp'
import type { NispBatch, NispBatchAudit, NispReschedulePreview } from '@/services/nisp'
import type { CertProduct } from '@/types/certProduct'
import { formatDate, formatPrice } from '@/utils/format'
import { hasConfiguredContent, timestampChanged } from './batchContent'

const LEVEL_LABELS: Record<string, string> = {
  '1': 'NISP一级',
  '2': 'NISP二级',
}

const STATUS_CONFIG: Record<string, { text: string; color: string }> = {
  draft: { text: '草稿', color: 'default' },
  published: { text: '已发布', color: 'green' },
  registration_closed: { text: '报名关闭', color: 'orange' },
  finalized: { text: '已结束', color: 'blue' },
  archived: { text: '已归档', color: 'default' },
  cancelled: { text: '已取消', color: 'red' },
}

const STATUS_OPTIONS = Object.entries(STATUS_CONFIG).map(([value, item]) => ({
  value,
  label: item.text,
}))

interface BatchListContext {
  keyword?: string
  level?: '1' | '2'
  status?: string
  page?: number
  scrollY?: number
}

const BATCH_LIST_CONTEXT_KEY = 'nisp.batch-list.context'

function readBatchListContext(): BatchListContext {
  try {
    const raw = window.sessionStorage.getItem(BATCH_LIST_CONTEXT_KEY)
    return raw ? JSON.parse(raw) as BatchListContext : {}
  } catch {
    return {}
  }
}

function suggestedBatchName(level: '1' | '2'): string {
  return `NISP${level === '1' ? '一' : '二'}级 · ${dayjs().format('YYYY年M月')}考试批次`
}

function currentPriceCents(batch: NispBatch): number {
  return batch.level === '1' ? batch.level1_price_cents : batch.level2_price_cents
}

function formatDateOrNull(value?: string | null): string {
  return value ? formatDate(value) : '-'
}

function isoOrNull(value?: dayjs.Dayjs | null): string | null {
  return value ? value.toISOString() : null
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  'nisp.batch.create': '创建批次',
  'nisp.batch.update': '更新批次',
  'nisp.batch.publish': '发布批次',
  'nisp.batch.close': '关闭报名',
  'nisp.batch.cancel': '取消批次',
  'nisp.batch.reschedule': '改期',
}

function auditSummaryText(item: NispBatchAudit): string {
  const summary = item.summary || {}
  const before = summary.before as Record<string, unknown> | undefined
  const after = summary.after as Record<string, unknown> | undefined
  if (before && after) {
    return [
      `考试时间 ${formatDateOrNull(before.exam_date as string | null)} → ${formatDateOrNull(after.exam_date as string | null)}`,
      `报名截止 ${formatDateOrNull(before.apply_end as string | null)} → ${formatDateOrNull(after.apply_end as string | null)}`,
      `考试地点 ${String(before.exam_location || '未设置')} → ${String(after.exam_location || '未设置')}`,
      before.status !== after.status ? `状态 ${before.status} → ${after.status}` : '',
      typeof summary.active_registrations === 'number' ? `有效报名 ${summary.active_registrations} 人` : '',
      typeof summary.paid_registrations === 'number' ? `已支付 ${summary.paid_registrations} 人` : '',
      summary.reopened ? '已重新开放报名' : '',
    ].filter(Boolean).join('；')
  }
  const changed = summary.changed_fields
  if (Array.isArray(changed) && changed.length) return `字段：${changed.join('、')}`
  return Object.keys(summary).length ? JSON.stringify(summary) : '-'
}

export default function NispBatchOverrides() {
  const navigate = useNavigate()
  const [batchOpen, setBatchOpen] = useState(false)
  const [editingBatch, setEditingBatch] = useState<NispBatch | null>(null)
  const [savingAction, setSavingAction] = useState<'draft' | 'publish' | 'edit' | 'content' | null>(null)
  const [qrcodeBatch, setQrcodeBatch] = useState<NispBatch | null>(null)
  const [rescheduleTarget, setRescheduleTarget] = useState<NispBatch | null>(null)
  const [reschedulePreview, setReschedulePreview] = useState<NispReschedulePreview | null>(null)
  const [rescheduleLoading, setRescheduleLoading] = useState(false)
  const [rescheduleSaving, setRescheduleSaving] = useState(false)
  const [auditTarget, setAuditTarget] = useState<NispBatch | null>(null)
  const [auditItems, setAuditItems] = useState<NispBatchAudit[]>([])
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditTotal, setAuditTotal] = useState(0)
  const [auditPage, setAuditPage] = useState(1)
  const [auditPageSize, setAuditPageSize] = useState(50)
  const rescheduleRequest = useRef(0)
  const [products, setProducts] = useState<CertProduct[]>([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [form] = Form.useForm()
  const [rescheduleForm] = Form.useForm()
  const returnContext = useMemo(readBatchListContext, [])
  const [keyword, setKeyword] = useState<string | undefined>(returnContext.keyword)
  const [levelFilter, setLevelFilter] = useState<'1' | '2' | undefined>(returnContext.level)
  const [statusFilter, setStatusFilter] = useState<string | undefined>(returnContext.status)

  const watchLevel = Form.useWatch('level', form) as '1' | '2' | undefined
  const watchName = Form.useWatch('name', form) as string | undefined
  const watchApplyStart = Form.useWatch('apply_start', form)
  const watchApplyEnd = Form.useWatch('apply_end', form)
  const watchExamDate = Form.useWatch('exam_date', form)
  const watchExamLocation = Form.useWatch('exam_location', form)
  const watchCapacity = Form.useWatch('capacity', form)
  const watchPrice = Form.useWatch('price', form)
  const watchDescription = Form.useWatch('description', form)
  const watchRegistrationNotice = Form.useWatch('registration_notice', form)
  const hasDisplayContent = hasConfiguredContent(
    typeof watchDescription === 'string' ? watchDescription : null,
    typeof watchRegistrationNotice === 'string' ? watchRegistrationNotice : null,
  )
  const contentOnly = Boolean(
    editingBatch && editingBatch.plan_status !== 'draft',
  )

  useEffect(() => {
    certProductService
      .list({ type: 'nisp', page: 1, page_size: 100 })
      .then((page) => setProducts(page.items))
      .catch(() => setProducts([]))
      .finally(() => setProductsLoading(false))
  }, [])

  const { data, loading, pagination, refresh } = usePagination(
    (page) => nispService.listBatches({
      ...page,
      keyword,
      level: levelFilter,
      status: statusFilter,
    }),
    [keyword, levelFilter, statusFilter],
    { initialPage: returnContext.page },
  )

  useEffect(() => {
    window.sessionStorage.removeItem(BATCH_LIST_CONTEXT_KEY)
    if (typeof returnContext.scrollY === 'number') {
      const timer = window.setTimeout(() => window.scrollTo({ top: returnContext.scrollY }), 120)
      return () => window.clearTimeout(timer)
    }
  }, [returnContext])

  const selectedProductCode = watchLevel ? `NISP-${watchLevel}` : ''
  const selectedProduct = products.find(
    (item) => item.code === selectedProductCode && item.is_active,
  )

  const defaultTrainingOrg = (level: '1' | '2') => (
    (data?.items ?? []).find((item) => item.level === level && item.training_org)?.training_org
  )

  const openCreate = () => {
    const level = '1' as const
    setEditingBatch(null)
    form.resetFields()
    form.setFieldsValue({
      level,
      name: suggestedBatchName(level),
      training_org: defaultTrainingOrg(level),
      payment_timeout_minutes: 30,
      resubmission_window_hours: 72,
      max_resubmissions: 2,
    })
    setBatchOpen(true)
  }

  const handleLevelChange = (level: '1' | '2') => {
    const otherLevel = level === '1' ? '2' : '1'
    if (!watchName || watchName === suggestedBatchName(otherLevel)) {
      form.setFieldsValue({ name: suggestedBatchName(level) })
    }
    if (!form.getFieldValue('training_org')) {
      form.setFieldsValue({ training_org: defaultTrainingOrg(level) })
    }
  }

  const validatePublishFields = (
    values: {
      apply_start?: dayjs.Dayjs
      apply_end?: dayjs.Dayjs
      exam_date?: dayjs.Dayjs | null
    },
    publish: boolean,
  ): string | null => {
    if (values.apply_start && values.apply_end && values.apply_start.isAfter(values.apply_end)) {
      return '报名开始时间必须早于截止时间'
    }
    if (
      values.exam_date
      && values.apply_end
      && values.exam_date.isBefore(values.apply_end)
    ) {
      return '考试时间不能早于报名截止时间'
    }
    if (publish && !values.exam_date) return '保存并发布前必须填写考试时间'
    return null
  }

  const submitBatch = async (action: 'draft' | 'publish' | 'edit') => {
    const text = (value: unknown) => {
      if (value == null) return undefined
      const trimmed = String(value).trim()
      return trimmed || null
    }
    if (contentOnly) {
      let values: { description?: string; registration_notice?: string }
      try {
        values = await form.validateFields([
          'description',
          'registration_notice',
        ]) as { description?: string; registration_notice?: string }
      } catch {
        return
      }
      setSavingAction('content')
      try {
        await nispService.updateBatch(editingBatch!.id, {
          description: text(values.description),
          registration_notice: text(values.registration_notice),
        })
        message.success('NISP 展示内容已更新')
        setBatchOpen(false)
        refresh()
      } catch (error) {
        message.error(error instanceof Error ? error.message : '保存失败')
      } finally {
        setSavingAction(null)
      }
      return
    }

    let values: Record<string, unknown>
    try {
      values = await form.validateFields()
    } catch {
      return
    }

    const schedule = {
      apply_start: values.apply_start as dayjs.Dayjs | undefined,
      apply_end: values.apply_end as dayjs.Dayjs | undefined,
      exam_date: values.exam_date as dayjs.Dayjs | null | undefined,
    }
    const scheduleError = validatePublishFields(schedule, action === 'publish')
    if (scheduleError) {
      message.warning(scheduleError)
      return
    }

    const payload = {
      name: String(values.name ?? '').trim(),
      training_org: values.training_org ? String(values.training_org).trim() : undefined,
      apply_start: schedule.apply_start?.toISOString() as string,
      apply_end: schedule.apply_end?.toISOString() as string,
      exam_date: schedule.exam_date?.toISOString() ?? null,
      exam_location: values.exam_location ? String(values.exam_location).trim() : undefined,
      capacity: Number(values.capacity),
      price_cents: Math.round(Number(values.price) * 100),
      payment_timeout_minutes: values.payment_timeout_minutes == null
        ? undefined
        : Number(values.payment_timeout_minutes),
      resubmission_window_hours: values.resubmission_window_hours == null
        ? undefined
        : Number(values.resubmission_window_hours),
      max_resubmissions: values.max_resubmissions == null
        ? undefined
        : Number(values.max_resubmissions),
      description: text(values.description),
      registration_notice: text(values.registration_notice),
    }

    setSavingAction(action)
    try {
      if (editingBatch) {
        await nispService.updateBatch(editingBatch.id, payload)
        message.success('NISP 批次已更新')
      } else {
        await nispService.createFullBatch({
          ...payload,
          level: (values.level as '1' | '2') || '1',
          publish: action === 'publish',
        })
        message.success(action === 'publish' ? 'NISP 批次已创建并发布' : 'NISP 批次草稿已保存')
      }
      setBatchOpen(false)
      refresh()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSavingAction(null)
    }
  }

  const handleEdit = (batch: NispBatch) => {
    setEditingBatch(batch)
    form.resetFields()
    form.setFieldsValue({
      level: batch.level,
      name: batch.plan_name,
      training_org: batch.training_org,
      apply_start: batch.apply_start ? dayjs(batch.apply_start) : undefined,
      apply_end: batch.apply_end ? dayjs(batch.apply_end) : undefined,
      exam_date: batch.exam_date ? dayjs(batch.exam_date) : undefined,
      exam_location: batch.exam_location,
      capacity: batch.capacity,
      price: currentPriceCents(batch) / 100,
      payment_timeout_minutes: batch.payment_timeout_minutes,
      resubmission_window_hours: batch.resubmission_window_hours,
      max_resubmissions: batch.max_resubmissions,
      description: batch.description,
      registration_notice: batch.registration_notice,
    })
    setBatchOpen(true)
  }

  const handleEditContent = (batch: NispBatch) => {
    setEditingBatch(batch)
    form.resetFields()
    form.setFieldsValue({
      description: batch.description,
      registration_notice: batch.registration_notice,
    })
    setBatchOpen(true)
  }

  const openReschedule = async (batch: NispBatch) => {
    const request = ++rescheduleRequest.current
    setRescheduleTarget(batch)
    setReschedulePreview(null)
    setRescheduleLoading(true)
    rescheduleForm.resetFields()
    rescheduleForm.setFieldsValue({
      exam_date: batch.exam_date ? dayjs(batch.exam_date) : undefined,
      apply_end: batch.apply_end ? dayjs(batch.apply_end) : undefined,
      exam_location: batch.exam_location ?? undefined,
      reopen_registration: false,
      confirm_enrolled: false,
    })
    try {
      const preview = await nispService.reschedulePreview(batch.id)
      if (request === rescheduleRequest.current) setReschedulePreview(preview)
    } catch (error) {
      if (request === rescheduleRequest.current) {
        message.error(error instanceof Error ? error.message : '加载改期影响失败')
        setRescheduleTarget(null)
      }
    } finally {
      if (request === rescheduleRequest.current) setRescheduleLoading(false)
    }
  }

  const closeReschedule = () => {
    rescheduleRequest.current += 1
    setRescheduleTarget(null)
    setReschedulePreview(null)
    setRescheduleLoading(false)
    setRescheduleSaving(false)
  }

  const submitReschedule = async () => {
    if (!rescheduleTarget) return
    let values: Record<string, unknown>
    try {
      values = await rescheduleForm.validateFields()
    } catch {
      return
    }
    const nextExam = isoOrNull(values.exam_date as dayjs.Dayjs | undefined)
    const nextEnd = isoOrNull(values.apply_end as dayjs.Dayjs | undefined)
    const nextLocation = values.exam_location
      ? String(values.exam_location).trim()
      : ''
    const currentExam = rescheduleTarget.exam_date
    const currentEnd = rescheduleTarget.apply_end
    const currentLocation = rescheduleTarget.exam_location ?? ''
    const payload: {
      exam_date?: string
      apply_end?: string
      exam_location?: string | null
      reopen_registration?: boolean
      confirm_enrolled?: boolean
      reason: string
    } = {
      confirm_enrolled: Boolean(values.confirm_enrolled),
      reason: String(values.reason ?? '').trim(),
    }
    if (nextExam && timestampChanged(nextExam, currentExam)) payload.exam_date = nextExam
    if (nextEnd && timestampChanged(nextEnd, currentEnd)) payload.apply_end = nextEnd
    if (nextLocation !== currentLocation) payload.exam_location = nextLocation
    if (values.reopen_registration) payload.reopen_registration = true
    if (!payload.exam_date && !payload.apply_end && payload.exam_location === undefined) {
      message.warning('请至少修改一项：考试时间/报名截止/考试地点')
      return
    }

    setRescheduleSaving(true)
    try {
      await nispService.rescheduleBatch(rescheduleTarget.id, payload)
      message.success('已改期，考生须知将自动失效并需重新确认')
      closeReschedule()
      refresh()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '改期失败')
    } finally {
      setRescheduleSaving(false)
    }
  }

  const loadAudit = async (batch: NispBatch, page = 1, pageSize = 50) => {
    setAuditLoading(true)
    try {
      const result = await nispService.batchAudit(
        batch.id,
        { page, page_size: pageSize },
      )
      setAuditItems(result.items)
      setAuditTotal(result.total)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '加载变更记录失败')
    } finally {
      setAuditLoading(false)
    }
  }

  const openAudit = (batch: NispBatch) => {
    setAuditTarget(batch)
    setAuditItems([])
    setAuditTotal(0)
    setAuditPage(1)
    setAuditPageSize(50)
    void loadAudit(batch, 1, 50)
  }

  const displayContentFields = (
    <>
      <Form.Item
        name='description'
        label='批次说明'
        extra='展示在报名须知页「批次说明」区域；发布后仍可修改'
      >
        <Input.TextArea rows={3} maxLength={5000} showCount placeholder='选填。介绍本批次安排、适用人群等' />
      </Form.Item>
      <Form.Item
        name='registration_notice'
        label='报名注意事项（考前注意事项）'
        extra='展示在须知页「报名注意事项」卡片；修改后考生需重新确认须知'
      >
        <Input.TextArea rows={3} maxLength={5000} showCount placeholder='选填。如退改规则、材料要求、考试纪律等' />
      </Form.Item>
    </>
  )

  const publishBatch = async (batch: NispBatch) => {
    try {
      await nispService.publishBatch(batch.id)
      message.success('批次已发布')
      refresh()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '发布失败')
    }
  }

  const closeRegistration = async (batch: NispBatch) => {
    try {
      await nispService.closeRegistration(batch.id)
      message.success('报名已关闭')
      refresh()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '关闭报名失败')
    }
  }

  const cancelBatch = (batch: NispBatch) => {
    Modal.confirm({
      title: '取消批次并关闭报名？',
      content: '未付款报名将关闭，已付款报名将进入待退款确认。',
      okText: '取消批次',
      okButtonProps: { danger: true },
      cancelText: '再想想',
      onOk: async () => {
        try {
          await nispService.cancelBatch(batch.id)
          message.success('批次已取消，已付款报名请在退款管理中确认退款')
          refresh()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '取消失败')
        }
      },
    })
  }

  const openWorkbench = (
    row: NispBatch,
    status?: 'pending_review' | 'rejected_awaiting_resubmission' | 'approved',
  ) => {
    window.sessionStorage.setItem(BATCH_LIST_CONTEXT_KEY, JSON.stringify({
      keyword,
      level: levelFilter,
      status: statusFilter,
      page: pagination.current,
      scrollY: window.scrollY,
    }))
    navigate(`/admin/certification/nisp/batches/${row.id}${status ? `?status=${status}` : ''}`, {
      state: { breadcrumbTitle: row.plan_name },
    })
  }

  const columns: ColumnsType<NispBatch> = [
    {
      title: '批次名称',
      dataIndex: 'plan_name',
      width: 220,
      ellipsis: true,
      render: (value: string, row) => (
        <Button type='link' size='small' onClick={() => openWorkbench(row)}>
          {value}
        </Button>
      ),
    },
    {
      title: '级别',
      dataIndex: 'level',
      width: 100,
      render: (value: string) => (
        <Tag color={value === '1' ? 'blue' : 'purple'}>{LEVEL_LABELS[value] || value}</Tag>
      ),
    },
    {
      title: '状态',
      dataIndex: 'plan_status',
      width: 100,
      render: (value: string) => {
        const cfg = STATUS_CONFIG[value] ?? { text: value, color: 'default' }
        return <Tag color={cfg.color}>{cfg.text}</Tag>
      },
    },
    {
      title: '报名时间',
      width: 210,
      render: (_, row) => `${formatDateOrNull(row.apply_start)} ~ ${formatDateOrNull(row.apply_end)}`,
    },
    {
      title: '考试时间',
      dataIndex: 'exam_date',
      width: 120,
      render: (value: string | null) => formatDateOrNull(value),
    },
    {
      title: '报名费',
      width: 100,
      render: (_, row) => formatPrice(currentPriceCents(row)),
    },
    {
      title: '名额',
      width: 95,
      render: (_, row) => `${row.occupied_count}/${row.capacity}`,
    },
    {
      title: '报名办理',
      key: 'registration-counts',
      width: 175,
      render: (_, row) => (
        <Space size={4} wrap>
          {([
            ['pending_review', '待初审'],
            ['rejected_awaiting_resubmission', '待补正'],
            ['approved', '初审通过'],
          ] as const).map(([status, label]) => (
            <Button
              key={status}
              size='small'
              type='link'
              style={{ padding: 0, height: 22 }}
              onClick={() => openWorkbench(row, status)}
            >
              {label} {row.registration_counts?.[status] ?? 0}
            </Button>
          ))}
        </Space>
      ),
    },
    {
      title: '操作',
      width: 260,
      fixed: 'right',
      render: (_, row) => {
        const menuItems = [
          row.plan_status === 'draft' && {
            key: 'edit',
            label: '编辑批次',
          },
          row.plan_status === 'draft' && {
            key: 'publish',
            label: '发布批次',
          },
          ['published', 'registration_closed'].includes(row.plan_status) && {
            key: 'content',
            label: '编辑展示内容',
          },
          ['published', 'registration_closed'].includes(row.plan_status) && {
            key: 'reschedule',
            label: '改期',
          },
          { key: 'audit', label: '变更记录' },
          row.plan_status === 'published' && {
            key: 'close',
            label: '关闭报名',
          },
          ['published', 'registration_closed'].includes(row.plan_status) && {
            key: 'cancel',
            danger: true,
            label: '取消批次',
          },
        ].filter(Boolean) as Array<{ key: string; label: string; danger?: boolean }>

        return (
          <Space size={4}>
            <Button size='small' type='primary' ghost onClick={() => openWorkbench(row)}>
              管理报名
            </Button>
            <Button
              size='small'
              onClick={() => setQrcodeBatch(row)}
            >
              负责老师微信
            </Button>
            {menuItems.length > 0 && <Dropdown
              trigger={['click']}
              menu={{
                items: menuItems,
                onClick: ({ key }) => {
                  if (key === 'edit') handleEdit(row)
                  if (key === 'content') handleEditContent(row)
                  if (key === 'reschedule') void openReschedule(row)
                  if (key === 'audit') void openAudit(row)
                  if (key === 'publish') void publishBatch(row)
                  if (key === 'close') void closeRegistration(row)
                  if (key === 'cancel') cancelBatch(row)
                },
              }}
            >
              <Button size='small'>
                更多 <DownOutlined />
              </Button>
            </Dropdown>}
          </Space>
        )
      },
    },
  ]

  return (
    <>
      <Space style={{ marginBottom: 16 }} wrap>
        <Input.Search
          allowClear
          placeholder='搜索批次名称'
          style={{ width: 220 }}
          defaultValue={keyword}
          onSearch={setKeyword}
        />
        <Select
          allowClear
          placeholder='级别'
          style={{ width: 120 }}
          value={levelFilter}
          onChange={setLevelFilter}
          options={[
            { value: '1', label: 'NISP一级' },
            { value: '2', label: 'NISP二级' },
          ]}
        />
        <Select
          allowClear
          placeholder='状态'
          style={{ width: 130 }}
          value={statusFilter}
          onChange={setStatusFilter}
          options={STATUS_OPTIONS}
        />
        <Button icon={<ReloadOutlined />} onClick={refresh}>刷新</Button>
        <Button type='primary' icon={<PlusOutlined />} onClick={openCreate}>
          新建批次
        </Button>
      </Space>

      <Table
        rowKey='id'
        columns={columns}
        dataSource={data?.items ?? []}
        loading={loading}
        pagination={pagination}
        scroll={{ x: 1310 }}
      />

      <Drawer
        title={contentOnly
          ? `编辑展示内容 · ${editingBatch?.plan_name ?? ''}`
          : editingBatch
            ? `编辑 NISP 批次 · ${editingBatch.plan_name}`
            : '新建 NISP 考试批次'}
        open={batchOpen}
        onClose={() => setBatchOpen(false)}
        width='min(820px, 94vw)'
        footer={
          <Space style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button onClick={() => setBatchOpen(false)}>取消</Button>
            {!editingBatch && (
              <Button
                loading={savingAction === 'draft'}
                onClick={() => void submitBatch('draft')}
              >
                保存草稿
              </Button>
            )}
            <Button
              type='primary'
              loading={savingAction === 'publish' || savingAction === 'edit' || savingAction === 'content'}
              onClick={() => void submitBatch(editingBatch ? 'edit' : 'publish')}
            >
              {contentOnly ? '保存展示内容' : editingBatch ? '保存修改' : '保存并发布'}
            </Button>
          </Space>
        }
        destroyOnClose
      >
        {contentOnly ? (
          <Form form={form} layout='vertical'>
            <Alert
              type='info'
              showIcon
              style={{ marginBottom: 16 }}
              message='已发布批次仅允许修改展示内容；名称、排期、价格和高级规则已锁定。'
            />
            {displayContentFields}
          </Form>
        ) : (
        <Form form={form} layout='vertical' requiredMark='optional'>
          <Divider orientation='left' orientationMargin={0}>
            ① 考试级别
          </Divider>
          <Form.Item name='level' label='级别' rules={[{ required: true, message: '请选择级别' }]}>
            <Radio.Group
              disabled={Boolean(editingBatch)}
              onChange={(event) => handleLevelChange(event.target.value as '1' | '2')}
              options={[
                { value: '1', label: 'NISP 一级' },
                { value: '2', label: 'NISP 二级' },
              ]}
              optionType='button'
              buttonStyle='solid'
            />
          </Form.Item>
          <Alert
            type={productsLoading ? 'info' : selectedProduct ? 'success' : 'warning'}
            showIcon
            message={
              productsLoading
                ? '正在检查对应级别认证产品...'
                : selectedProduct
                ? `自动关联认证产品：${selectedProduct.code} · ${selectedProduct.chinese_name}`
                : `未找到已上架的 ${selectedProductCode || 'NISP'} 认证产品，请先在认证产品中配置`
            }
          />

          <Divider orientation='left' orientationMargin={0}>
            ② 基本信息
          </Divider>
          <Form.Item
            name='name'
            label='批次名称'
            rules={[{ required: true, whitespace: true, message: '请输入批次名称' }]}
          >
            <Input maxLength={128} placeholder={suggestedBatchName(watchLevel ?? '1')} />
          </Form.Item>
          <Form.Item name='training_org' label='培训机构'>
            <Input maxLength={128} placeholder='选填；将写入考生报名快照' />
          </Form.Item>

          <Divider orientation='left' orientationMargin={0}>
            ③ 报名安排
          </Divider>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name='apply_start' label='报名开始' rules={[{ required: true, message: '请选择' }]}>
                <DatePicker showTime style={{ width: '100%' }} placeholder='报名开始时间' />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name='apply_end' label='报名截止' rules={[{ required: true, message: '请选择' }]}>
                <DatePicker showTime style={{ width: '100%' }} placeholder='报名截止时间' />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name='capacity' label='招生名额' rules={[{ required: true, message: '请输入' }]}>
                <InputNumber min={1} precision={0} style={{ width: '100%' }} placeholder='可报名人数上限' />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name='price'
                label={watchLevel === '2' ? '本批次二级报名费（元）' : '本批次一级报名费（元）'}
                rules={[{ required: true, message: '请输入' }]}
              >
                <InputNumber min={0} precision={2} style={{ width: '100%' }} prefix='¥' placeholder='0.00' />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation='left' orientationMargin={0}>
            ④ 考试安排
          </Divider>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name='exam_date'
                label='考试时间'
                extra='草稿可暂缺；保存并发布前必须填写'
              >
                <DatePicker showTime style={{ width: '100%' }} placeholder='考试时间' />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name='exam_location' label='考试地点'>
                <Input maxLength={256} placeholder='线下考试填写地址' />
              </Form.Item>
            </Col>
          </Row>
          <Divider orientation='left' orientationMargin={0}>
            ⑤ 报名要求预览
          </Divider>
          <div
            style={{
              padding: 16,
              borderRadius: 8,
              background: '#f5f7fb',
              fontSize: 13,
              lineHeight: '24px',
            }}
          >
            <div>
              <Typography.Text strong>考生需填写：</Typography.Text>
              姓名、拼音、专业、学校、身份证号、手机号、邮箱、报考省份。
            </div>
            <div>
              <Typography.Text strong>必须提交材料：</Typography.Text>
              身份证双面、证件照
              {watchLevel === '2' && '、学籍报告、NISP二级申请表'}。
            </div>
            <div>
              <Typography.Text strong>文件限制：</Typography.Text>
              每份材料不超过 10MB；证件照为 JPG，其余材料为 PDF。
            </div>
            {watchLevel === '2' && (
              <div>
                <Typography.Text strong>二级额外信息：</Typography.Text>
                性别、年龄、学历、通信地址、邮编。
              </div>
            )}
            <div>
              <Typography.Text strong>导出资料：</Typography.Text>
              NISP {watchLevel === '2' ? '二级' : '一级'}模板、汇总表和考生独立附件包。
            </div>
          </div>

          <Divider orientation='left' orientationMargin={0}>
            ⑥ 展示内容
          </Divider>
          {displayContentFields}

          <Divider orientation='left' orientationMargin={0}>
            高级规则
          </Divider>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name='payment_timeout_minutes' label='支付时限（分钟）'>
                <InputNumber min={1} max={1440} precision={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name='resubmission_window_hours' label='补正时限（小时）'>
                <InputNumber min={1} max={720} precision={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name='max_resubmissions' label='补正次数上限'>
                <InputNumber min={0} max={10} precision={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation='left' orientationMargin={0}>
            批次摘要
          </Divider>
          <Descriptions
            size='small'
            bordered
            column={1}
            items={[
              { key: 'level', label: '级别', children: LEVEL_LABELS[watchLevel ?? '1'] },
              {
                key: 'apply',
                label: '报名时间',
                children: `${formatDateOrNull(watchApplyStart?.toISOString())} ~ ${formatDateOrNull(watchApplyEnd?.toISOString())}`,
              },
              {
                key: 'price',
                label: '报名费',
                children: watchPrice == null ? '-' : formatPrice(Math.round(watchPrice * 100)),
              },
              { key: 'capacity', label: '招生名额', children: watchCapacity ?? '-' },
              {
                key: 'exam',
                label: '考试安排',
                children: `${formatDateOrNull(watchExamDate?.toISOString())}${watchExamLocation ? ` · ${watchExamLocation}` : ''}`,
              },
              {
                key: 'content',
                label: '展示内容',
                children: hasDisplayContent ? '已配置' : '未配置',
              },
            ]}
          />

          <Typography.Text type='secondary' style={{ fontSize: 12 }}>
            保存草稿不会展示到小程序；保存并发布会由后端在同一事务中创建批次、关联对应级别认证产品并校验发布信息。
          </Typography.Text>
        </Form>
        )}
      </Drawer>

      <Modal
        title={rescheduleTarget ? `NISP 批次改期 · ${rescheduleTarget.plan_name}` : 'NISP 批次改期'}
        open={Boolean(rescheduleTarget)}
        onCancel={closeReschedule}
        onOk={() => void submitReschedule()}
        confirmLoading={rescheduleSaving}
        okButtonProps={{ disabled: rescheduleLoading }}
        okText='保存改期'
        width={640}
        destroyOnHidden
      >
        {rescheduleLoading && <Alert type='info' showIcon message='正在读取该批次的有效报名与已支付人数…' />}
        {reschedulePreview && (
          <>
            <Descriptions size='small' bordered column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label='当前考试时间'>
                {formatDateOrNull(reschedulePreview.current_exam_date)}
              </Descriptions.Item>
              <Descriptions.Item label='当前报名截止'>
                {formatDateOrNull(reschedulePreview.current_apply_end)}
              </Descriptions.Item>
              <Descriptions.Item label='有效报名'>
                {reschedulePreview.active_registrations} 人
              </Descriptions.Item>
              <Descriptions.Item label='已支付'>
                {reschedulePreview.paid_registrations} 人
              </Descriptions.Item>
            </Descriptions>
            {reschedulePreview.active_registrations > 0 && (
              <Alert
                type='warning'
                showIcon
                style={{ marginBottom: 16 }}
                message='改期不会自动退款或改约，请另行通知已报名考生；考生须知会失效并需重新确认。'
              />
            )}
          </>
        )}
        <Form form={rescheduleForm} layout='vertical'>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name='exam_date' label='新考试时间'>
                <DatePicker showTime style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name='apply_end' label='新报名截止'>
                <DatePicker showTime style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name='exam_location' label='考试地点'>
            <Input maxLength={256} placeholder='不修改可留空；清空表示移除考试地点' />
          </Form.Item>
          {reschedulePreview?.plan_status === 'registration_closed' && (
            <Form.Item name='reopen_registration' valuePropName='checked'>
              <Checkbox>同时重新开放报名（调整报名截止时必选）</Checkbox>
            </Form.Item>
          )}
          <Form.Item
            name='reason'
            label='改期原因'
            rules={[{ required: true, whitespace: true, message: '请填写官方改期依据' }]}
          >
            <Input.TextArea rows={3} maxLength={500} showCount placeholder='如：官方调整考试安排' />
          </Form.Item>
          {Boolean(reschedulePreview?.active_registrations) && (
            <Form.Item
              name='confirm_enrolled'
              valuePropName='checked'
              rules={[{
                validator: (_, value) => value
                  ? Promise.resolve()
                  : Promise.reject(new Error('请确认已知悉对已报名考生的影响')),
              }]}
            >
              <Checkbox>我已确认改期对已报名考生的影响</Checkbox>
            </Form.Item>
          )}
        </Form>
      </Modal>

      <Drawer
        title={auditTarget ? `变更记录 · ${auditTarget.plan_name}` : '变更记录'}
        open={Boolean(auditTarget)}
        onClose={() => setAuditTarget(null)}
        width='min(900px, 94vw)'
      >
        <Table
          rowKey='id'
          size='small'
          loading={auditLoading}
          dataSource={auditItems}
          pagination={{
            current: auditPage,
            pageSize: auditPageSize,
            total: auditTotal,
            showSizeChanger: true,
            pageSizeOptions: ['20', '50', '100', '200'],
            onChange: (page, pageSize) => {
              setAuditPage(page)
              setAuditPageSize(pageSize)
              if (auditTarget) void loadAudit(auditTarget, page, pageSize)
            },
          }}
          columns={[
            {
              title: '时间',
              dataIndex: 'created_at',
              width: 170,
              render: (value: string) => formatDate(value),
            },
            {
              title: '动作',
              dataIndex: 'action',
              width: 120,
              render: (value: string) => AUDIT_ACTION_LABELS[value] || value,
            },
            {
              title: '操作人',
              dataIndex: 'actor_admin_id',
              width: 100,
              render: (value: number | null) => value ? `#${value}` : '系统',
            },
            {
              title: '原因',
              dataIndex: 'reason',
              width: 180,
              ellipsis: true,
              render: (value: string | null) => value || '-',
            },
            {
              title: '变更摘要',
              render: (_, row: NispBatchAudit) => auditSummaryText(row),
            },
          ]}
        />
      </Drawer>

      <ConsultationGroupDialog
        open={Boolean(qrcodeBatch)}
        planId={qrcodeBatch?.plan_id ?? null}
        batchName={qrcodeBatch?.plan_name ?? ''}
        onClose={() => setQrcodeBatch(null)}
      />
    </>
  )
}

import { useMemo, useState } from 'react'
import { DatePicker, Input, Select, Table, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { Dayjs } from 'dayjs'
import { SearchForm, type SearchField } from '@/components/SearchForm'
import { usePagination } from '@/hooks/usePagination'
import { userService } from '@/services/users'
import type { ReviewRecord, ReviewTargetType } from '@/types/user'
import { formatDate } from '@/utils/format'

const { RangePicker } = DatePicker
const { Text } = Typography

const TARGET_LABELS: Record<string, string> = {
  identity: '实名',
  student: '学生',
  enterprise: '历史企业',
  order: '历史订单',
}

const ACTION_MAP: Record<string, { text: string; color: string }> = {
  approve: { text: '通过', color: 'green' },
  reject: { text: '驳回', color: 'red' },
}

interface ReviewQuery {
  target_type?: ReviewTargetType
  action?: 'approve' | 'reject'
  keyword?: string
  reviewer?: string
  created_at_start?: string
  created_at_end?: string
}

/**
 * 用户管理「审核记录」页签：跨用户/跨类型的只读审计视图。
 * 单用户、单订单的完整记录仍由详情抽屉里的 ReviewHistory 呈现。
 */
export default function ReviewRecordsTab({ onOpenUser }: { onOpenUser?: (userId: number) => void }) {
  const [query, setQuery] = useState<ReviewQuery>({})

  const fields = useMemo<SearchField[]>(() => [
    {
      name: 'target_type',
      label: '对象类型',
      span: 4,
      render: () => (
        <Select
          allowClear
          placeholder="全部"
          options={Object.entries(TARGET_LABELS).map(([value, label]) => ({ value, label }))}
        />
      ),
    },
    {
      name: 'action',
      label: '结果',
      span: 3,
      render: () => (
        <Select
          allowClear
          placeholder="全部"
          options={[
            { value: 'approve', label: '通过' },
            { value: 'reject', label: '驳回' },
          ]}
        />
      ),
    },
    {
      name: 'keyword',
      label: '对象',
      span: 5,
      render: () => <Input allowClear placeholder="手机号 / 姓名 / 订单号" />,
    },
    {
      name: 'reviewer',
      label: '审核人',
      span: 4,
      render: () => <Input allowClear placeholder="审核人姓名" />,
    },
    {
      name: 'range',
      label: '审核时间',
      span: 8,
      render: () => <RangePicker showTime style={{ width: '100%' }} />,
    },
  ], [])

  const { data, loading, pagination } = usePagination(
    (page) => userService.reviewHistory({ ...query, ...page }),
    [query],
  )

  const handleSearch = (values: Record<string, unknown>) => {
    const range = values.range as [Dayjs | null, Dayjs | null] | undefined
    setQuery({
      target_type: values.target_type as ReviewTargetType | undefined,
      action: values.action as 'approve' | 'reject' | undefined,
      keyword: (values.keyword as string | undefined)?.trim() || undefined,
      reviewer: (values.reviewer as string | undefined)?.trim() || undefined,
      created_at_start: range?.[0] ? range[0].toISOString() : undefined,
      created_at_end: range?.[1] ? range[1].toISOString() : undefined,
    })
  }

  const columns: ColumnsType<ReviewRecord> = [
    { title: '时间', dataIndex: 'created_at', width: 170, render: (value: string) => formatDate(value) },
    {
      title: '对象类型',
      dataIndex: 'target_type',
      width: 100,
      render: (value: string) => <Tag>{TARGET_LABELS[value] ?? value}</Tag>,
    },
    {
      title: '对象',
      width: 240,
      render: (_, record) => {
        const label = record.target_label || `#${record.target_id}`
        const isUser = record.target_type === 'identity' || record.target_type === 'student'
        return isUser && onOpenUser
          ? <a onClick={() => onOpenUser(record.target_id)}>{label}</a>
          : <Text>{label}</Text>
      },
    },
    {
      title: '审核人',
      width: 130,
      render: (_, record) => record.reviewer_name || `#${record.reviewer_id}`,
    },
    {
      title: '结果',
      dataIndex: 'action',
      width: 90,
      render: (value: string) => {
        const config = ACTION_MAP[value]
        return <Tag color={config?.color}>{config?.text ?? value}</Tag>
      },
    },
    {
      title: '备注',
      dataIndex: 'comment',
      ellipsis: true,
      render: (value: string | null) => value || '-',
    },
  ]

  return (
    <div>
      <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        只读审计视图：谁在什么时候审了谁、通过还是驳回。点击「对象」可跳到该用户；某个用户或订单的完整记录在详情抽屉里。
      </Text>
      <SearchForm fields={fields} onSearch={handleSearch} onReset={() => setQuery({})} />
      <Table
        rowKey="id"
        columns={columns}
        dataSource={data?.items ?? []}
        loading={loading}
        pagination={pagination}
      />
    </div>
  )
}

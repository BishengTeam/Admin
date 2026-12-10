import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Popconfirm, Space, Table, Tag, message } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { DownloadOutlined, PlusOutlined } from '@ant-design/icons'
import { certExchangeService, type CertExchangeBatch } from '@/services/certExchange'
import { downloadBlob } from '@/utils/download'
import { formatDate } from '@/utils/format'
import { BatchFormModal } from './BatchFormModal'
import { BatchDetailDrawer } from './BatchDetailDrawer'

const STATUS_META: Record<CertExchangeBatch['status'], { label: string; color: string }> = {
  draft: { label: '草稿', color: 'default' },
  open: { label: '开放中', color: 'green' },
  closed: { label: '已关闭', color: 'red' },
  archived: { label: '已归档', color: 'purple' },
}

export default function CertExchangePage() {
  const navigate = useNavigate()
  const [batches, setBatches] = useState<CertExchangeBatch[]>([])
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CertExchangeBatch | null>(null)
  const [detail, setDetail] = useState<CertExchangeBatch | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    certExchangeService
      .batches()
      .then((data) => {
        setBatches(data)
        // 抽屉里的统计要跟着刷新，否则导入后仍显示旧人数
        setDetail((prev) => (prev ? data.find((item) => item.id === prev.id) ?? prev : null))
      })
      .catch((error) => message.error(error instanceof Error ? error.message : '批次加载失败'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const archiveBatch = async (batch: CertExchangeBatch) => {
    try {
      await certExchangeService.archiveBatch(batch.id)
      message.success('批次已归档，可在回收站恢复或彻底删除')
      setDetail((prev) => (prev?.id === batch.id ? null : prev))
      load()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '归档失败')
    }
  }

  const exportBatch = async (batch: CertExchangeBatch) => {
    try {
      const blob = await certExchangeService.exportBatch(batch.id)
      downloadBlob(blob, `证书置换名单_${batch.id}.xlsx`)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '导出失败')
    }
  }

  const columns: ColumnsType<CertExchangeBatch> = [
    {
      title: '批次名称',
      dataIndex: 'title',
      render: (value: string, row) => (
        <a onClick={() => setDetail(row)}>{value}</a>
      ),
    },
    {
      title: '认证产品',
      dataIndex: 'cert_product_name',
      width: 200,
      ellipsis: true,
      render: (value: string | null | undefined) => value || '未绑定（按深信服）',
    },
    {
      title: '对应竞赛',
      dataIndex: 'competition_title',
      width: 200,
      ellipsis: true,
      render: (value: string | null | undefined) => (
        value
          ? (
            <a
              onClick={() => navigate(`/admin/operations/competitions?keyword=${encodeURIComponent(value)}`)}
            >
              {value}
            </a>
          )
          : <span style={{ color: '#999' }}>未关联</span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (value: CertExchangeBatch['status']) => (
        <Tag color={STATUS_META[value].color}>{STATUS_META[value].label}</Tag>
      ),
    },
    { title: '分数线', dataIndex: 'pass_score', width: 90 },
    { title: '换证费', dataIndex: 'fee_yuan', width: 100, render: (value: string) => `¥${value}` },
    { title: '名单', dataIndex: 'candidate_count', width: 80 },
    { title: '查询', dataIndex: 'query_count', width: 80 },
    {
      title: '订单（已付/全部）',
      width: 150,
      render: (_: unknown, row) => `${row.paid_count} / ${row.order_count}`,
    },
    {
      title: '开放时间',
      width: 220,
      render: (_: unknown, row) => {
        if (!row.open_at && !row.close_at) return '不限'
        const start = row.open_at ? formatDate(row.open_at) : '不限'
        const end = row.close_at ? formatDate(row.close_at) : '不限'
        return `${start} ~ ${end}`
      },
    },
    {
      title: '操作',
      width: 260,
      render: (_: unknown, row) => (
        <Space size={8}>
          <a onClick={() => { setEditing(row); setFormOpen(true) }}>编辑</a>
          <a onClick={() => setDetail(row)}>名单</a>
          <a onClick={() => exportBatch(row)}><DownloadOutlined /> 导出</a>
          <Popconfirm
            title="归档这个批次？"
            description="归档后小程序入口消失、不能查询和下单；可在回收站恢复或彻底删除"
            okText="归档"
            cancelText="取消"
            onConfirm={() => archiveBatch(row)}
          >
            <a style={{ color: '#fa8c16' }}>归档</a>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <Space style={{ marginBottom: 16, justifyContent: 'space-between', width: '100%' }}>
        <Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); setFormOpen(true) }}>
            新建批次
          </Button>
        </Space>
        <Button onClick={load}>刷新</Button>
      </Space>

      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={batches}
        pagination={{ pageSize: 20, showSizeChanger: false }}
      />

      <BatchFormModal
        open={formOpen}
        batch={editing}
        onClose={() => setFormOpen(false)}
        onSaved={load}
      />
      <BatchDetailDrawer
        batch={detail}
        onClose={() => setDetail(null)}
        onChanged={load}
      />
    </div>
  )
}

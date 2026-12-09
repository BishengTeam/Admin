import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  Button,
  Drawer,
  Input,
  Popconfirm,
  Radio,
  Space,
  Table,
  Tabs,
  Tag,
  Upload,
  message,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { UploadFile } from 'antd/es/upload/interface'
import { DownloadOutlined, InboxOutlined, SearchOutlined } from '@ant-design/icons'
import { certExchangeService, type CertExchangeBatch, type CertExchangeCandidate, type CertExchangeQueryLog, type ImportPreview, type ImportRow } from '@/services/certExchange'
import { downloadBlob } from '@/utils/download'
import { formatDate } from '@/utils/format'

const PAGE_SIZE = 20

export function BatchDetailDrawer({ batch, onClose, onChanged }: {
  batch: CertExchangeBatch | null
  onClose: () => void
  onChanged: () => void
}) {
  const open = Boolean(batch)
  const [tab, setTab] = useState('roster')
  // 导入/新增查询后要让列表 tab 自己重拉一次：只刷新批次统计不会改变 batch.id，
  // 子组件 useEffect 不会重跑，表格会停在导入前的空结果。
  const [refreshKey, setRefreshKey] = useState(0)
  const refreshAll = () => {
    setRefreshKey((value) => value + 1)
    onChanged()
  }

  return (
    <Drawer
      title={batch ? `证书置换中心 · ${batch.title}` : '证书置换中心'}
      open={open}
      onClose={onClose}
      width={1080}
      destroyOnClose
    >
      {batch && (
        <Tabs
          activeKey={tab}
          onChange={setTab}
          items={[
            { key: 'roster', label: `成绩名单（${batch.candidate_count}）`, children: <RosterTab batch={batch} refreshKey={refreshKey} onChanged={onChanged} /> },
            { key: 'import', label: '导入成绩表', children: <ImportTab batch={batch} onImported={refreshAll} /> },
            { key: 'queries', label: `查询记录（${batch.query_count}）`, children: <QueriesTab batch={batch} refreshKey={refreshKey} /> },
          ]}
        />
      )}
    </Drawer>
  )
}

function RosterTab({ batch, refreshKey, onChanged }: { batch: CertExchangeBatch; refreshKey: number; onChanged: () => void }) {
  const [keyword, setKeyword] = useState('')
  const [searchText, setSearchText] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<CertExchangeCandidate[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [clearing, setClearing] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    certExchangeService
      .candidates(batch.id, { keyword: searchText || undefined, page, page_size: PAGE_SIZE })
      .then((data) => {
        setRows(data.items)
        setTotal(data.total)
      })
      .catch((error) => message.error(error instanceof Error ? error.message : '名单加载失败'))
      .finally(() => setLoading(false))
  }, [batch.id, page, searchText])

  useEffect(() => { load() }, [load, refreshKey])

  const removeOne = async (row: CertExchangeCandidate) => {
    setDeletingId(row.id)
    try {
      await certExchangeService.deleteCandidate(batch.id, row.id)
      message.success('成绩已删除')
      if (rows.length === 1 && page > 1) setPage(page - 1)
      else load()
      onChanged()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '删除失败')
    } finally {
      setDeletingId(null)
    }
  }

  const clearAll = async () => {
    setClearing(true)
    try {
      const result = await certExchangeService.clearCandidates(batch.id)
      message.success(
        result.skipped
          ? `已清空 ${result.deleted} 条，${result.skipped} 条因已有换证订单保留`
          : `已清空 ${result.deleted} 条成绩`,
      )
      setPage(1)
      load()
      onChanged()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '清空失败')
    } finally {
      setClearing(false)
    }
  }

  const columns: ColumnsType<CertExchangeCandidate> = [
    { title: '竞赛分数', dataIndex: 'score', width: 100, sorter: (a, b) => a.score - b.score },
    { title: '姓名', dataIndex: 'name', width: 120 },
    { title: '联系方式', dataIndex: 'phone', width: 140 },
    { title: '常用QQ号', dataIndex: 'qq', width: 120, render: (value: string) => value || '-' },
    { title: '身份证号', dataIndex: 'id_card', width: 200, render: (value: string) => value || '-' },
    { title: '学校', dataIndex: 'school', ellipsis: true },
    {
      title: '是否达标',
      width: 100,
      render: (_: unknown, row) => (
        row.score >= batch.pass_score ? <Tag color="green">达标</Tag> : <Tag>未达标</Tag>
      ),
    },
    {
      title: '操作',
      width: 90,
      render: (_: unknown, row) => (
        <Popconfirm
          title="删除这条成绩？"
          description="删除后该学生无法再按此成绩查询或换证"
          okText="删除"
          cancelText="取消"
          okButtonProps={{ danger: true }}
          onConfirm={() => removeOne(row)}
        >
          <a style={{ color: '#ff4d4f' }}>{deletingId === row.id ? '删除中…' : '删除'}</a>
        </Popconfirm>
      ),
    },
  ]

  const exportFile = async () => {
    setExporting(true)
    try {
      const blob = await certExchangeService.exportBatch(batch.id)
      downloadBlob(blob, `证书置换名单_${batch.id}.xlsx`)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '导出失败')
    } finally {
      setExporting(false)
    }
  }

  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <Space>
        <Input
          allowClear
          value={keyword}
          placeholder="姓名 / 手机号"
          prefix={<SearchOutlined />}
          onChange={(event) => setKeyword(event.target.value)}
          onPressEnter={() => { setPage(1); setSearchText(keyword.trim()) }}
          style={{ width: 240 }}
        />
        <Button onClick={() => { setPage(1); setSearchText(keyword.trim()) }}>搜索</Button>
        <Button icon={<DownloadOutlined />} loading={exporting} onClick={exportFile}>导出</Button>
        <Popconfirm
          title="清空本批成绩名单？"
          description="已建换证订单的学生会保留，其余全部删除"
          okText="清空"
          cancelText="取消"
          okButtonProps={{ danger: true }}
          onConfirm={clearAll}
        >
          <Button danger loading={clearing} disabled={total === 0}>清空名单</Button>
        </Popconfirm>
      </Space>
      <Table
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          onChange: setPage,
        }}
      />
    </Space>
  )
}

function ImportTab({ batch, onImported }: { batch: CertExchangeBatch; onImported: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [mode, setMode] = useState<'append' | 'replace'>('append')
  const [busy, setBusy] = useState(false)
  const [fileList, setFileList] = useState<UploadFile[]>([])

  const runPreview = (target: File, nextMode: 'append' | 'replace') => {
    setBusy(true)
    setPreview(null)
    certExchangeService
      .previewImport(batch.id, target, nextMode)
      .then(setPreview)
      .catch((error) => message.error(error instanceof Error ? error.message : '文件解析失败'))
      .finally(() => setBusy(false))
  }

  const pick = (target: File) => {
    setFile(target)
    runPreview(target, mode)
  }

  const changeMode = (value: 'append' | 'replace') => {
    setMode(value)
    // 追加模式会把「库里已存在的手机号」算作冲突，覆盖模式不算，切换后要重新预览
    if (file) runPreview(file, value)
  }

  const commit = async () => {
    if (!file) return
    setBusy(true)
    try {
      const result = await certExchangeService.importCandidates(batch.id, file, mode)
      message.success(`已导入 ${result.imported} 人`)
      setFile(null)
      setPreview(null)
      setFileList([])
      onImported()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '导入失败')
    } finally {
      setBusy(false)
    }
  }

  const columns: ColumnsType<ImportRow> = [
    { title: '行号', dataIndex: 'row', width: 70 },
    { title: '竞赛分数', dataIndex: 'score', width: 100 },
    { title: '姓名', dataIndex: 'name', width: 110 },
    { title: '联系方式', dataIndex: 'phone', width: 140 },
    { title: '常用QQ号', dataIndex: 'qq', width: 120, render: (value: string | null) => value || '-' },
    { title: '身份证号', dataIndex: 'id_card', width: 190, render: (value: string | null) => value || '-' },
    { title: '学校', dataIndex: 'school', ellipsis: true, render: (value: string | null) => value || '-' },
    {
      title: '校验',
      width: 220,
      render: (_: unknown, row) =>
        row.status === 'ok' ? <Tag color="green">可导入</Tag> : <Tag color="red">{row.message}</Tag>,
    },
  ]

  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <Alert
        type="info"
        showIcon
        message="表格列：竞赛分数、姓名、联系方式、常用QQ号、身份证号、学校"
        description="前三列必需；手机号重复、格式错误或身份证校验位不对的行会被拦下，整份文件不会部分导入。"
      />
      <Upload.Dragger
        accept=".xlsx"
        maxCount={1}
        fileList={fileList}
        beforeUpload={(target) => { setFileList([target as unknown as UploadFile]); pick(target as File); return false }}
        onRemove={() => { setFileList([]); setFile(null); setPreview(null) }}
      >
        <p className="ant-upload-drag-icon"><InboxOutlined /></p>
        <p className="ant-upload-text">点击或拖拽 xlsx 到这里</p>
      </Upload.Dragger>

      {preview && (
        <>
          <Space>
            <Tag color="green">可导入 {preview.valid}</Tag>
            <Tag color={preview.invalid ? 'red' : 'default'}>异常 {preview.invalid}</Tag>
            <span>共 {preview.total} 行{preview.rows.length < preview.total ? `，仅展示前 ${preview.rows.length} 行` : ''}</span>
          </Space>
          <Radio.Group value={mode} onChange={(event) => changeMode(event.target.value)}>
            <Radio.Button value="append">追加到现有名单</Radio.Button>
            <Radio.Button value="replace">覆盖整份名单</Radio.Button>
          </Radio.Group>
          {mode === 'replace' && (
            <Alert type="warning" showIcon message={`覆盖会删除本批次现有 ${batch.candidate_count} 条名单，请确认已备份`} />
          )}
          <Button type="primary" loading={busy} disabled={preview.invalid > 0} onClick={commit}>
            {preview.invalid > 0 ? '存在异常行，无法导入' : `确认导入 ${preview.valid} 人`}
          </Button>
          <Table
            rowKey="row"
            size="small"
            columns={columns}
            dataSource={preview.rows}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            rowClassName={(row) => (row.status === 'error' ? 'cert-exchange-import-error' : '')}
          />
        </>
      )}
    </Space>
  )
}

function QueriesTab({ batch, refreshKey }: { batch: CertExchangeBatch; refreshKey: number }) {
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<CertExchangeQueryLog[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setLoading(true)
    certExchangeService
      .queries({ batch_id: batch.id, page, page_size: PAGE_SIZE })
      .then((data) => { setRows(data.items); setTotal(data.total) })
      .catch((error) => message.error(error instanceof Error ? error.message : '查询记录加载失败'))
      .finally(() => setLoading(false))
  }, [batch.id, page, refreshKey])

  const columns: ColumnsType<CertExchangeQueryLog> = [
    { title: '时间', dataIndex: 'created_at', width: 180, render: (value: string) => formatDate(value) },
    { title: '用户 ID', dataIndex: 'user_id', width: 120 },
    {
      title: '结果',
      width: 140,
      render: (_: unknown, row) => (row.matched ? <Tag color="green">命中 {row.result_score}</Tag> : <Tag>未命中</Tag>),
    },
    { title: 'IP', dataIndex: 'ip', render: (value: string | null) => value || '-' },
  ]

  return (
    <Table
      rowKey="id"
      size="middle"
      loading={loading}
      columns={columns}
      dataSource={rows}
      pagination={{ current: page, pageSize: PAGE_SIZE, total, showSizeChanger: false, onChange: setPage }}
    />
  )
}

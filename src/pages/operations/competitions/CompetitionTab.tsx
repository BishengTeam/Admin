import { useState } from 'react'
import {
  Table, Button, Input, Select, Switch, Space, Modal, Form, DatePicker, InputNumber,
  Row, Col, Divider, Tag, Typography, message,
} from 'antd'
import { MinusCircleOutlined, PlusOutlined, SearchOutlined, TrophyOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { PageContainer } from '@/components/PageContainer'
import { ConfirmButton } from '@/components/ConfirmButton'
import { ImageUpload } from '@/components/ImageUpload'
import { PdfAttachmentUpload } from '@/components/PdfAttachmentUpload'
import { usePagination } from '@/hooks/usePagination'
import { usePermission } from '@/hooks/usePermission'
import { competitionAdminService } from '@/services/competition'
import { quizService } from '@/services/quiz'
import { formatDate } from '@/utils/format'
import { requiredRule } from '@/utils/validator'
import type { Competition } from '@/types/competition'
import type { QuizLibrary } from '@/types/quiz'
import FormFieldBuilder, { type FormField } from './FormFieldBuilder'

const { RangePicker } = DatePicker
const { Text } = Typography

const LIBRARY_STATUS_LABELS: Record<QuizLibrary['status'], string> = {
  draft: '草稿',
  published: '已发布',
  suspended: '已停用',
  archived: '已归档',
  deleted: '已删除',
}

type FormValues = {
  name?: string
  description?: string
  cover_url?: string
  poster_url?: string
  attachments?: { title: string; pages: string[] }[]
  time_range?: [dayjs.Dayjs | null, dayjs.Dayjs | null]
  registration_deadline?: dayjs.Dayjs | null
  is_active?: boolean
  show_schedule?: boolean
  show_signup?: boolean
  show_cert_exchange?: boolean
  cert_exchange_url?: string
  tracks?: { id?: number | null; name: string; max_participants: number; sort_order: number }[]
  custom_fields?: FormField[]
  quiz_library_id?: number | null
}

export default function CompetitionTab() {
  const canWrite = usePermission('competition:write')
  // 从证书置换中心「对应竞赛」跳转过来时带 ?keyword=，直接作为初始筛选词。
  const initialKeyword = new URLSearchParams(window.location.search).get('keyword') ?? ''
  const [keyword, setKeyword] = useState(initialKeyword)
  const [searchText, setSearchText] = useState(initialKeyword)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<Competition | null>(null)
  const [form] = Form.useForm<FormValues>()
  const [libraryOptions, setLibraryOptions] = useState<{ value: number; label: string }[]>([])
  const [libraryLoading, setLibraryLoading] = useState(false)

  const { data, loading, pagination, refresh } = usePagination(
    (page) => competitionAdminService.list({ keyword: searchText || undefined, ...page }),
    [searchText],
  )

  const loadLibraryOptions = async () => {
    setLibraryLoading(true)
    try {
      const libs = await quizService.listLibraries()
      setLibraryOptions(
        libs
          .filter((lib) => lib.status !== 'archived' && lib.status !== 'deleted')
          .map((lib) => ({
            value: lib.id,
            label: lib.status === 'published' ? lib.name : `${lib.name}（${LIBRARY_STATUS_LABELS[lib.status]}）`,
          })),
      )
    } catch {
      // 题库选项加载失败不阻塞赛事编辑，保留已加载选项
    } finally {
      setLibraryLoading(false)
    }
  }

  const handleAdd = () => {
    setEditingItem(null)
    form.resetFields()
    form.setFieldsValue({ is_active: true, show_schedule: true, show_signup: true, show_cert_exchange: false, cert_exchange_url: '', tracks: [{ name: '', max_participants: 0, sort_order: 0 }] })
    void loadLibraryOptions()
    setModalOpen(true)
  }

  const handleEdit = (item: Competition) => {
    setEditingItem(item)
    void loadLibraryOptions()
    form.setFieldsValue({
      name: item.name,
      description: item.description ?? '',
      cover_url: item.cover_url ?? '',
      poster_url: item.poster_url ?? '',
      attachments: item.attachments ?? [],
      time_range: [
        item.start_time ? dayjs(item.start_time) : null,
        item.end_time ? dayjs(item.end_time) : null,
      ],
      registration_deadline: item.registration_deadline ? dayjs(item.registration_deadline) : undefined,
      is_active: item.is_active,
      show_schedule: item.show_schedule ?? true,
      show_signup: item.show_signup ?? true,
      show_cert_exchange: item.show_cert_exchange ?? false,
      cert_exchange_url: item.cert_exchange_url ?? '',
      quiz_library_id: item.quiz_library_id ?? undefined,
      tracks: item.tracks.map((t) => ({
        id: t.id,
        name: t.name,
        max_participants: t.max_participants,
        sort_order: t.sort_order,
      })),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      custom_fields: (item as any).custom_fields || [],
    })
    setModalOpen(true)
  }

  const handleDelete = async (id: number) => {
    await competitionAdminService.remove(id)
    message.success('已删除')
    refresh()
  }

  const handleToggle = async (id: number, checked: boolean) => {
    await competitionAdminService.update(id, { is_active: checked })
    message.success(checked ? '已发布' : '已下架')
    refresh()
  }

  const handleSubmit = async () => {
    const values = await form.validateFields()
    const [start, end] = values.time_range || []
    const payload = {
      name: values.name ?? '',
      description: values.description || null,
      cover_url: values.cover_url || null,
      poster_url: values.poster_url || null,
      attachments: values.attachments ?? [],
      start_time: start ? start.toISOString() : null,
      end_time: end ? end.toISOString() : null,
      registration_deadline: values.registration_deadline
        ? values.registration_deadline.toISOString()
        : null,
      is_active: values.is_active ?? true,
      show_schedule: values.show_schedule ?? true,
      show_signup: values.show_signup ?? true,
      show_cert_exchange: values.show_cert_exchange ?? false,
      cert_exchange_url: values.cert_exchange_url?.trim() || null,
      tracks: (values.tracks ?? []).map((t, i) => ({
        id: t.id ?? null,
        name: t.name,
        max_participants: t.max_participants ?? 0,
        sort_order: t.sort_order ?? i,
      })),
      custom_fields: values.custom_fields ?? [],
      quiz_library_id: values.quiz_library_id ?? null,
    }
    if (editingItem) {
      await competitionAdminService.update(editingItem.id, payload)
      message.success('更新成功')
    } else {
      await competitionAdminService.create(payload)
      message.success('创建成功')
    }
    setModalOpen(false)
    refresh()
  }

  const columns: ColumnsType<Competition> = [
    {
      title: '赛事', dataIndex: 'name', ellipsis: true,
      render: (v: string, r) => (
        <Space>
          <TrophyOutlined style={{ color: '#FA8C16' }} />
          <span>{v}</span>
          {!r.is_active && <Tag>未发布</Tag>}
        </Space>
      ),
    },
    {
      title: '赛道', width: 240,
      render: (_, r) => (
        <Space wrap size={4}>
          {r.tracks.length === 0 && <Text type='secondary'>未配置</Text>}
          {r.tracks.map((t) => (
            <Tag key={t.id} color='orange'>
              {t.name} {t.enrolled}/{t.max_participants || '∞'}
            </Tag>
          ))}
        </Space>
      ),
    },
    { title: '已报名', dataIndex: 'total_enrolled', width: 80, align: 'center' },
    {
      title: '练习题库', width: 170, ellipsis: true,
      render: (_, r) => r.quiz_library_name
        ? <Tag color='blue'>{r.quiz_library_name}</Tag>
        : <Text type='secondary'>未绑定</Text>,
    },
    {
      title: '比赛时间', width: 220,
      render: (_, r) => {
        const s = r.start_time?.slice(0, 10) || '-'
        const e = r.end_time?.slice(0, 10) || '-'
        return `${s} ~ ${e}`
      },
    },
    {
      title: '报名截止', width: 215,
      render: (_, r) => {
        if (!r.registration_deadline) {
          return <Tag color='green'>不限（赛前可报）</Tag>
        }
        const passed = dayjs(r.registration_deadline).isBefore(dayjs())
        return (
          <Space size={4} style={{ whiteSpace: 'nowrap' }}>
            <span>{formatDate(r.registration_deadline, 'YYYY-MM-DD HH:mm')}</span>
            {passed
              ? <Tag>已截止</Tag>
              : <Tag color='green'>报名中</Tag>}
          </Space>
        )
      },
    },
    {
      title: '发布', dataIndex: 'is_active', width: 90,
      render: (v: boolean, r) => (
        <Switch
          checked={v}
          disabled={!canWrite}
          onChange={(c) => handleToggle(r.id, c)}
          checkedChildren='发布'
          unCheckedChildren='下架'
        />
      ),
    },
    {
      title: '操作', width: 120,
      render: (_, r) => (
        <Space>
          {canWrite && <Button type='link' size='small' onClick={() => handleEdit(r)}>编辑</Button>}
          {canWrite && (
            <ConfirmButton
              title='删除赛事'
              description='将同时删除其赛道配置，确认删除？'
              danger type='link' size='small'
              onConfirm={() => handleDelete(r.id)}
            >
              删除
            </ConfirmButton>
          )}
        </Space>
      ),
    },
  ]

  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Input
          placeholder='搜索赛事名称...'
          prefix={<SearchOutlined />}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          style={{ width: 220 }}
          onPressEnter={() => setSearchText(keyword)}
          allowClear
        />
        <Button type='primary' onClick={() => setSearchText(keyword)}>查询</Button>
        <Button onClick={() => { setKeyword(''); setSearchText(''); }}>重置</Button>
        {canWrite && (
          <Button type='primary' icon={<PlusOutlined />} onClick={handleAdd}>新增赛事</Button>
        )}
      </Space>

      <Table rowKey='id' columns={columns} dataSource={data?.items} loading={loading} pagination={pagination} />

      <Modal
        title={
          <Space>
            <TrophyOutlined style={{ color: '#FA8C16' }} />
            <span>{editingItem ? `编辑赛事 · ${editingItem.name}` : '新增赛事'}</span>
          </Space>
        }
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        okText={editingItem ? '保存' : '创建'}
        cancelText='取消'
        forceRender
        width={680}
      >
        <Form form={form} layout='vertical' style={{ marginTop: 20 }} requiredMark='optional'>
          <Divider orientation='left' orientationMargin={0} style={{ margin: '4px 0 16px' }}>
            <Text type='secondary' style={{ fontSize: 13 }}>赛事信息</Text>
          </Divider>

          <Form.Item name='name' label='赛事名称' rules={[requiredRule('名称')]}>
            <Input placeholder='如：网络技术大赛' maxLength={128} />
          </Form.Item>
          <Form.Item name='cover_url' label='封面图'>
            <ImageUpload
              crop={{ width: 1404, height: 640, title: '赛事封面', fixed: true }}
              hint={'赛事封面（竞赛列表卡片 + 详情页大图）\n固定裁剪输出：1404 × 640 px（约 2.2 : 1）\n裁剪框大小固定，拖动选择截取位置\n输出 JPG，单张 ≤ 5MB'}
            />
          </Form.Item>
          <Form.Item
            name='poster_url'
            label='详情页长图海报'
            tooltip='赛事详情页顶部的完整长图；不传则详情页回退显示赛事封面'
          >
            <ImageUpload
              hint={'赛事详情页长图海报（完整展示、不裁切）\n建议竖向长图，宽度 ≥ 1080 px\n图片内可含报名二维码等信息\n输出 JPG，单张 ≤ 5MB'}
            />
          </Form.Item>
          <Form.Item name='description' label='赛事介绍'>
            <Input.TextArea rows={3} placeholder='赛事说明、参赛要求等' maxLength={2000} showCount />
          </Form.Item>

          <Divider orientation='left' orientationMargin={0} style={{ margin: '8px 0 16px' }}>
            <Text type='secondary' style={{ fontSize: 13 }}>时间设置</Text>
          </Divider>

          <Form.Item name='time_range' label='比赛时间'>
            <RangePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name='registration_deadline' label='报名截止'
            tooltip='截止后用户无法继续报名；不填则持续到比赛结束'
          >
            <DatePicker showTime style={{ width: '100%' }} placeholder='不填则不限' />
          </Form.Item>

          <Divider orientation='left' orientationMargin={0} style={{ margin: '8px 0 16px' }}>
            <Text type='secondary' style={{ fontSize: 13 }}>赛道配置</Text>
          </Divider>

          <Form.List name='tracks'>
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name }) => (
                  <Row key={key} gutter={12} align='middle'>
                    <Col span={9}>
                      <Form.Item
                        name={[name, 'name']}
                        rules={[{ required: true, message: '赛道名' }]}
                        style={{ marginBottom: 12 }}
                      >
                        <Input placeholder='赛道名称，如：网络赛道' maxLength={64} />
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item
                        name={[name, 'max_participants']}
                        style={{ marginBottom: 12 }}
                      >
                        <InputNumber min={0} precision={0} style={{ width: '100%' }} placeholder='名额 0 不限' />
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item
                        name={[name, 'sort_order']}
                        style={{ marginBottom: 12 }}
                      >
                        <InputNumber min={0} precision={0} style={{ width: '100%' }} placeholder='排序' />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Button
                        type='text' danger icon={<MinusCircleOutlined />}
                        onClick={() => remove(name)}
                        disabled={fields.length <= 1}
                      />
                    </Col>
                  </Row>
                ))}
                <Button
                  type='dashed' icon={<PlusOutlined />} block
                  onClick={() => add({ name: '', max_participants: 0, sort_order: fields.length })}
                >
                  添加赛道
                </Button>
              </>
            )}
          </Form.List>

          <Divider orientation='left' orientationMargin={0} style={{ margin: '8px 0 16px' }}>
            <Text type='secondary' style={{ fontSize: 13 }}>在线查阅附件</Text>
          </Divider>

          <Form.Item name='attachments' label={null}>
            <PdfAttachmentUpload />
          </Form.Item>

          <Divider orientation='left' orientationMargin={0} style={{ margin: '8px 0 16px' }}>
            <Text type='secondary' style={{ fontSize: 13 }}>报名表单配置</Text>
          </Divider>

          <Form.Item name='custom_fields' label={null}>
            <FormFieldBuilder />
          </Form.Item>

          <Divider orientation='left' orientationMargin={0} style={{ margin: '8px 0 16px' }}>
            <Text type='secondary' style={{ fontSize: 13 }}>练习题库</Text>
          </Divider>

          <Form.Item
            name='quiz_library_id'
            label='绑定题库'
            tooltip='绑定后，小程序赛事详情页底部展示「前往题库练习」入口'
            extra='仅已发布且开启用户入口的题库会在小程序显示；草稿/已停用题库可先绑定，题库发布后自动生效'
          >
            <Select
              showSearch
              allowClear
              optionFilterProp='label'
              loading={libraryLoading}
              placeholder='选择练习题库（可不绑）'
              options={libraryOptions}
            />
          </Form.Item>

          <Form.Item name='is_active' label='发布状态' valuePropName='checked' initialValue={true} style={{ marginTop: 16 }}>
            <Switch checkedChildren='发布' unCheckedChildren='下架' />
          </Form.Item>

          <Divider orientation='left' orientationMargin={0} style={{ margin: '8px 0 16px' }}>
            <Text type='secondary' style={{ fontSize: 13 }}>小程序详情页展示</Text>
          </Divider>
          <Row gutter={24}>
            <Col span={8}>
              <Form.Item
                name='show_schedule' label='比赛时间区块' valuePropName='checked' initialValue={true}
                tooltip='关闭后小程序详情页不展示“比赛时间 / 报名截止”；时间本身仍生效（用于截止判断）'
                style={{ marginBottom: 12 }}
              >
                <Switch checkedChildren='显示' unCheckedChildren='隐藏' />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name='show_signup' label='赛道报名区块' valuePropName='checked' initialValue={true}
                tooltip='关闭后小程序详情页不展示“选择赛道报名”，且线上报名接口同步关闭（如报名走线下渠道时使用）'
                style={{ marginBottom: 12 }}
              >
                <Switch checkedChildren='显示' unCheckedChildren='隐藏' />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name='show_cert_exchange' label='我要换证入口' valuePropName='checked' initialValue={false}
                tooltip='开启后小程序详情页底栏展示“我要换证”：配置了登记表链接则跳链接，否则跳该竞赛对应的换证批次（在「证书置换中心」批次上配置「对应竞赛」）'
                style={{ marginBottom: 12 }}
              >
                <Switch checkedChildren='显示' unCheckedChildren='隐藏' />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name='cert_exchange_url'
            label='换证登记表链接'
            tooltip='开启「我要换证入口」后，小程序优先跳转此链接（腾讯文档收集表 / 金数据表单）；留空则跳该竞赛对应的换证批次'
            style={{ marginBottom: 8 }}
          >
            <Input placeholder='https://docs.qq.com/form/page/xxxx' maxLength={512} allowClear />
          </Form.Item>

          <Text type='secondary' style={{ fontSize: 12 }}>
            发布后赛事展示在小程序竞赛专区；用户按赛道报名，赛道名额满后自动截止。
          </Text>
        </Form>
      </Modal>
    </>
  )
}

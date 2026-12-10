import { useEffect, useState } from 'react'
import { DatePicker, Divider, Form, Input, InputNumber, Modal, Select, Switch, Typography, message } from 'antd'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { ImageUpload } from '@/components/ImageUpload'
import { certExchangeService, type CertExchangeBatch, type CertExchangeBatchInput } from '@/services/certExchange'
import { certProductService } from '@/services/certProduct'
import { competitionAdminService } from '@/services/competition'
import { requiredRule, requiredSelectRule } from '@/utils/validator'

const { RangePicker } = DatePicker
const { Text } = Typography

const DIRECTIONS = [
  { value: 'SCSA-S', label: '安全服务认证工程师 SCSA-S' },
  { value: 'SCSA-T', label: '安全技术认证工程师 SCSA-T' },
  { value: 'SCCA-C', label: '云计算认证工程师 SCCA-C' },
  { value: 'SCSP-S', label: '安全服务认证资深工程师 SCSP-S' },
  { value: 'SCCP-C', label: '云计算认证资深工程师 SCCP-C' },
  { value: 'SCSE-T', label: '安全技术认证专家 SCSE-T' },
  { value: 'SCSE-S', label: '安全服务认证专家 SCSE-S' },
  { value: 'SCCE-C', label: '云计算认证专家 SCCE-C' },
]

type FormValues = {
  title: string
  cover_url?: string
  cert_product_id?: number
  competition_id?: number
  direction_code: string
  pass_score: number
  fee_yuan: number
  status: 'draft' | 'open' | 'closed'
  window?: [Dayjs | null, Dayjs | null]
  notice?: string
  wechat_id?: string
  contact_qq?: string
  contact_phone?: string
  contact_email?: string
  qr_image_url?: string
  bank_enabled: boolean
  account_name?: string
  bank_name?: string
  account_number?: string
  transfer_note?: string
}

const EMPTY: FormValues = {
  title: '',
  cover_url: '',
  direction_code: 'SCSA-T',
  pass_score: 600,
  fee_yuan: 0,
  status: 'draft',
  notice: '',
  wechat_id: '',
  contact_qq: '',
  contact_phone: '',
  contact_email: '',
  qr_image_url: '',
  bank_enabled: false,
}

export function BatchFormModal({ open, batch, onClose, onSaved }: {
  open: boolean
  batch: CertExchangeBatch | null
  onClose: () => void
  onSaved: () => void
}) {
  const [form] = Form.useForm<FormValues>()
  const [saving, setSaving] = useState(false)
  const [products, setProducts] = useState<Array<{ value: number; label: string; code: string }>>([])
  const [competitions, setCompetitions] = useState<Array<{ value: number; label: string }>>([])
  const bankEnabled = Form.useWatch('bank_enabled', form)

  useEffect(() => {
    certProductService
      .list({ page: 1, page_size: 100 })
      .then((res) => setProducts(
        res.items
          .filter((product) => product.is_active)
          .map((product) => ({
            value: product.id,
            label: `${product.chinese_name}（${product.code}）`,
            code: product.code,
          })),
      ))
      .catch(() => setProducts([]))
  }, [])

  useEffect(() => {
    competitionAdminService
      .list({ page: 1, page_size: 100 })
      .then((res) => setCompetitions(
        res.items.map((competition) => ({ value: competition.id, label: competition.name })),
      ))
      .catch(() => setCompetitions([]))
  }, [])

  useEffect(() => {
    if (!open) return
    if (!batch) {
      form.setFieldsValue(EMPTY)
      return
    }
    const account = (batch as CertExchangeBatch & { bank_account?: Record<string, string> | null }).bank_account ?? null
    form.setFieldsValue({
      title: batch.title,
      cover_url: batch.cover_url,
      cert_product_id: batch.cert_product_id ?? undefined,
      competition_id: batch.competition_id ?? undefined,
      direction_code: batch.direction_code,
      pass_score: batch.pass_score,
      fee_yuan: batch.fee_cents / 100,
      status: batch.status === 'archived' ? 'closed' : batch.status,
      window: batch.open_at || batch.close_at
        ? [batch.open_at ? dayjs(batch.open_at) : null, batch.close_at ? dayjs(batch.close_at) : null]
        : undefined,
      notice: batch.notice,
      wechat_id: batch.wechat_id,
      contact_qq: batch.contact_qq,
      contact_phone: batch.contact_phone,
      contact_email: batch.contact_email,
      qr_image_url: batch.qr_image_url,
      bank_enabled: Boolean(account),
      account_name: account?.account_name,
      bank_name: account?.bank_name,
      account_number: account?.account_number,
      transfer_note: account?.transfer_note,
    })
  }, [open, batch, form])

  const submit = async () => {
    const values = await form.validateFields()
    const payload: CertExchangeBatchInput = {
      title: values.title.trim(),
      cover_url: values.cover_url || '',
      cert_product_id: values.cert_product_id ?? null,
      competition_id: values.competition_id ?? null,
      direction_code: values.direction_code,
      pass_score: values.pass_score,
      fee_cents: Math.round(Number(values.fee_yuan || 0) * 100),
      status: values.status,
      notice: values.notice || '',
      wechat_id: values.wechat_id || '',
      contact_qq: values.contact_qq || '',
      contact_phone: values.contact_phone || '',
      contact_email: values.contact_email || '',
      qr_image_url: values.qr_image_url || '',
      open_at: values.window?.[0] ? values.window[0].toISOString() : null,
      close_at: values.window?.[1] ? values.window[1].toISOString() : null,
      bank_account: values.bank_enabled
        ? {
            account_name: (values.account_name || '').trim(),
            bank_name: (values.bank_name || '').trim(),
            account_number: (values.account_number || '').trim(),
            transfer_note: values.transfer_note || null,
          }
        : null,
    }
    setSaving(true)
    try {
      if (batch) {
        await certExchangeService.updateBatch(batch.id, payload)
        message.success('批次已保存')
      } else {
        await certExchangeService.createBatch(payload)
        message.success('批次已创建')
      }
      onSaved()
      onClose()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  // 编辑历史批次时，即便当前管理员没有竞赛列表权限，也能显示已绑定的竞赛名称
  const competitionOptions =
    batch?.competition_id &&
    batch.competition_title &&
    !competitions.some((item) => item.value === batch.competition_id)
      ? [{ value: batch.competition_id, label: batch.competition_title }, ...competitions]
      : competitions

  return (
    <Modal
      title={batch ? `编辑批次 · ${batch.title}` : '新建换证批次'}
      open={open}
      onCancel={onClose}
      onOk={submit}
      confirmLoading={saving}
      okText="保存"
      width={720}
      destroyOnClose
    >
      <Form form={form} layout="vertical" initialValues={EMPTY}>
        <Form.Item name="title" label="批次名称" rules={[requiredRule('批次名称')]}>
          <Input maxLength={128} placeholder="如：2026 全国 AI 安全竞赛 · 成都工业职业技术学院" />
        </Form.Item>
        <Form.Item
          name="cover_url"
          label="入口封面"
          extra="活动子 tab 入口卡封面，与活动卡同规格；留空时入口卡只显示标题与状态角标"
        >
          <ImageUpload
            endpoint="/admin/cert-exchange/cover"
            crop={{ width: 1404, height: 640, title: '入口封面', fixed: true }}
            hint="固定裁剪输出 1404 × 640 px"
          />
        </Form.Item>
        <Form.Item
          name="cert_product_id"
          label="绑定认证产品"
          tooltip="决定该批次订单归属厂商：收款确认与退款由对应厂商的资金审核权限处理；留空按深信服（SCSA-T）处理"
        >
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="选择认证产品（可选）"
            options={products}
            onChange={(value?: number) => {
              const product = products.find((item) => item.value === value)
              // 深信服方向与产品编码同名时顺带同步「报考方向」，其他产品保持手动选择
              if (product && DIRECTIONS.some((item) => item.value === product.code)) {
                form.setFieldsValue({ direction_code: product.code })
              }
            }}
          />
        </Form.Item>
        <Form.Item
          name="competition_id"
          label="对应竞赛"
          tooltip="竞赛详情页未配置换证登记表链接时，「我要换证」跳转该竞赛绑定的换证批次；小程序换证页也会显示并回跳对应竞赛。留空表示不关联"
        >
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="选择对应竞赛（可选）"
            options={competitionOptions}
          />
        </Form.Item>
        <Form.Item name="direction_code" label="报考方向" rules={[requiredSelectRule('报考方向')]}>
          <Select options={DIRECTIONS} showSearch optionFilterProp="label" />
        </Form.Item>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
          <Form.Item name="pass_score" label="分数线" rules={[requiredRule('分数线')]}>
            <InputNumber min={0} max={5000} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="fee_yuan" label="换证费（元）" rules={[requiredRule('换证费')]}>
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="status" label="状态">
            <Select
              options={[
                { value: 'draft', label: '草稿（学生不可见）' },
                { value: 'open', label: '开放' },
                { value: 'closed', label: '已关闭（仅可查历史）' },
              ]}
            />
          </Form.Item>
        </div>
        <Form.Item name="window" label="开放时间（留空表示不限）">
          <RangePicker showTime style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="notice" label="换证须知">
          <Input.TextArea rows={3} maxLength={5000} showCount placeholder="发证周期、所需材料、咨询方式等" />
        </Form.Item>

        <Divider orientation="left" plain>
          联系方式
        </Divider>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Form.Item name="wechat_id" label="微信号">
            <Input maxLength={64} placeholder="展示给学生的微信号" />
          </Form.Item>
          <Form.Item
            name="contact_qq"
            label="QQ 号"
            rules={[{ pattern: /^[1-9]\d{4,11}$/, message: 'QQ 号应为 5~12 位数字' }]}
          >
            <Input maxLength={32} placeholder="选填" />
          </Form.Item>
          <Form.Item
            name="contact_phone"
            label="联系电话"
            rules={[{ pattern: /^[0-9+\-() ]{5,32}$/, message: '只能包含数字、空格、+、-、括号' }]}
          >
            <Input maxLength={32} placeholder="选填" />
          </Form.Item>
          <Form.Item
            name="contact_email"
            label="邮箱"
            rules={[{ type: 'email', message: '邮箱格式不正确' }]}
          >
            <Input maxLength={128} placeholder="选填" />
          </Form.Item>
        </div>
        <Form.Item name="qr_image_url" label="咨询二维码">
          <ImageUpload endpoint="/admin/cert-exchange/qr" maxSize={5} />
        </Form.Item>

        <Divider orientation="left" plain>
          收款账户
        </Divider>
        <Form.Item name="bank_enabled" label="使用本批次专用账户" valuePropName="checked" extra="关闭时沿用系统全局对公账户配置">
          <Switch />
        </Form.Item>
        {bankEnabled && (
          <>
            <Form.Item name="account_name" label="户名" rules={[requiredRule('户名')]}>
              <Input maxLength={128} />
            </Form.Item>
            <Form.Item name="bank_name" label="开户行" rules={[requiredRule('开户行')]}>
              <Input maxLength={128} />
            </Form.Item>
            <Form.Item
              name="account_number"
              label="卡号"
              rules={[{ required: true, message: '请输入卡号' }, { pattern: /^[0-9]{8,40}$/, message: '卡号只能是 8~40 位数字' }]}
            >
              <Input maxLength={40} />
            </Form.Item>
            <Form.Item name="transfer_note" label="转账备注提示">
              <Input maxLength={500} placeholder="如：转账请备注姓名+手机号" />
            </Form.Item>
          </>
        )}
        <Text type="secondary">换证记录会出现在学生的「我的订单」，收款审核在「流水审核」页处理。</Text>
      </Form>
    </Modal>
  )
}

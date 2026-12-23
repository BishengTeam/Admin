import { Drawer, Descriptions, Space, Typography, Image } from 'antd'
import { FilePdfOutlined, FileImageOutlined } from '@ant-design/icons'
import { StatusTag } from '@/components/StatusTag'
import { ORDER_STATUS_MAP } from '@/core/constants'
import { formatDate, formatPrice } from '@/utils/format'
import type { OrderDetail } from '@/types/order'
import OfflinePaymentSection from './OfflinePaymentSection'
import { CHANNEL_LABELS } from '@/services/offlinePayment'
import ReviewHistory from '@/components/ReviewHistory'
import { isRensheProduct } from '@/utils/renshe'

const { Text, Link } = Typography

// ── extra_data 字段 → 中文标签 ──
const fieldLabelMap: Record<string, string> = {
  // 通用
  first_name: 'FirstName',
  last_name: 'LastName',
  education: '学历',
  gender: '性别',
  organization: '所在单位',
  exam_date: '考试日期',
  // 深信服
  email: '邮箱',
  exam_direction: '考试方向',
  mailing_address: '邮寄地址',
  // NISP
  pinyin: '姓名拼音',
  school: '学校',
  province: '省份',
  major: '专业',
  age: '年龄',
  address: '地址',
  zip_code: '邮编',
  // H3C
  country: '国别',
  language: '语言',
  // 职业技能等级认证
  branch: '分院',
}

// ── 各认证类型所需展示的字段顺序 ──
const certFieldOrder: Record<string, string[]> = {
  h3c: ['first_name', 'last_name', 'gender', 'education', 'organization', 'country', 'language', 'exam_date'],
  sangfor: ['first_name', 'last_name', 'email', 'exam_direction', 'exam_date', 'organization', 'mailing_address'],
  nisp1: ['pinyin', 'school', 'province', 'major'],
  nisp2: ['pinyin', 'school', 'gender', 'age', 'education', 'major', 'province', 'address', 'zip_code'],
  renshe: ['branch'],
}

// ── 附件类型判断 ──
function isImageUrl(url: string): boolean {
  return /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(url) || url.startsWith('data:image/')
}

function fileLabel(url: string): string {
  const name = url.split('/').pop() || url
  return name.length > 40 ? name.slice(0, 37) + '...' : name
}

interface OrderDetailDrawerProps {
  order: OrderDetail | null
  open: boolean
  onClose: () => void
  onChanged?: () => void
}

export default function OrderDetailDrawer({
  order,
  open,
  onClose,
  onChanged,
}: OrderDetailDrawerProps) {
  if (!order) return null

  const extra = order.extra_data as Record<string, unknown> | null
  const fieldKeys = extra?.business_type === 'sangfor' ? certFieldOrder.sangfor : certFieldOrder[order.product_type] ?? []
  const displayExtra = extra?.business_type === 'sangfor' ? extra.candidate_snapshot as Record<string, unknown> : extra
  const isRenshe = isRensheProduct(order.product_type)
  const attachments = isRenshe ? [] : order.attachments ?? []

  return (
    <Drawer
      title="订单详情"
      open={open}
      onClose={onClose}
      width={640}
    >
      {order.payment_channel === 'bank_transfer' && <OfflinePaymentSection key={order.id} orderId={order.id} onChanged={onChanged} />}
      {/* 基本信息 */}
      <Descriptions column={2} size="small" bordered style={{ marginBottom: 24 }}>
        <Descriptions.Item label="订单号" span={2}>
          <Text code>{order.out_trade_no}</Text>
        </Descriptions.Item>
        <Descriptions.Item label="用户">{order.candidate_name || '-'}</Descriptions.Item>
        <Descriptions.Item label="手机号">{order.candidate_phone || '-'}</Descriptions.Item>
        <Descriptions.Item label="订单类型">
          {order.order_kind === 'course' ? '课程' : '认证报名'}
        </Descriptions.Item>
        <Descriptions.Item label="支付方式">{CHANNEL_LABELS[order.payment_channel || "unknown"]}</Descriptions.Item>
        <Descriptions.Item label="商品类型">{order.product_type}</Descriptions.Item>
        <Descriptions.Item label="金额">
          <Text strong>{formatPrice(order.price)}</Text>
        </Descriptions.Item>
        <Descriptions.Item label="状态">
          <StatusTag status={order.status} map={ORDER_STATUS_MAP} />
        </Descriptions.Item>
        <Descriptions.Item label="下单时间" span={2}>
          {formatDate(order.created_at)}
        </Descriptions.Item>
        {order.paid_at && (
          <Descriptions.Item label="支付时间" span={2}>
            {formatDate(order.paid_at)}
          </Descriptions.Item>
        )}
        {order.closed_at && (
          <>
            <Descriptions.Item label="关闭时间" span={2}>
              {formatDate(order.closed_at)}
            </Descriptions.Item>
            <Descriptions.Item label="关闭原因">
              <Text type="secondary">{order.close_reason || '-'}</Text>
            </Descriptions.Item>
          </>
        )}
      </Descriptions>

      {/* 报名信息 (extra_data) */}
      {fieldKeys.length > 0 && extra && (
        <>
          <Text strong style={{ display: 'block', marginBottom: 12 }}>报名信息</Text>
          <Descriptions column={2} size="small" bordered style={{ marginBottom: 24 }}>
            {fieldKeys.map((key) => {
              const value = displayExtra?.[key]
              if (value == null || value === '') return null
              return (
                <Descriptions.Item key={key} label={fieldLabelMap[key] ?? key}>
                  {String(value)}
                </Descriptions.Item>
              )
            })}
          </Descriptions>
        </>
      )}

      {/* 附件 */}
      {attachments.length > 0 && (
        <>
          <Text strong style={{ display: 'block', marginBottom: 12 }}>附件材料</Text>
          <Space direction="vertical" style={{ width: '100%' }}>
            {attachments.map((url, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  background: '#fafafa',
                  borderRadius: 6,
                }}
              >
                <Space>
                  {isImageUrl(url) ? <FileImageOutlined /> : <FilePdfOutlined />}
                  <Text style={{ maxWidth: 280 }} ellipsis>
                    {fileLabel(url)}
                  </Text>
                </Space>
                <Space>
                  {isImageUrl(url) && <Image src={url} width={40} height={40} style={{ objectFit: 'cover', borderRadius: 4 }} />}
                  <Link href={url} target="_blank" rel="noopener noreferrer">
                    下载
                  </Link>
                </Space>
              </div>
            ))}
          </Space>
        </>
      )}

      {!isRenshe && (
        <>
          <Text strong style={{ display: 'block', marginTop: 24, marginBottom: 12 }}>审核记录</Text>
          <ReviewHistory targetType="order" targetId={order.id} />
        </>
      )}
    </Drawer>
  )
}

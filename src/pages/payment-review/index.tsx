import { Space, Tabs, Typography } from 'antd'
import { Link, useSearchParams } from 'react-router-dom'
import { RefundWorkbench } from '@/components/RefundWorkbench'
import { useAuth } from '@/hooks/useAuth'
import type { RefundVendor } from '@/services/refundWorkbench'

const VENDORS: Array<{ value: RefundVendor; label: string }> = [
  { value: 'h3c', label: 'H3C' },
  { value: 'nisp', label: 'NISP' },
  { value: 'renshe', label: '职业技能等级认证' },
  { value: 'sangfor', label: '深信服' },
]

export default function PaymentReviewPage() {
  const { permissions } = useAuth()
  const [searchParams] = useSearchParams()
  const isSuper = permissions.includes('*')
  const allowed = VENDORS.filter(
    item => isSuper || permissions.includes(`${item.value}:payment_review`),
  )
  if (!allowed.length) {
    const infoVendors = VENDORS.filter(
      item => isSuper || permissions.includes(`${item.value}:info_review`),
    )
    return (
      <Space direction='vertical'>
        <Typography.Text type='secondary'>当前账号没有认证流水审核权限。</Typography.Text>
        {infoVendors.map(item => (
          <Link key={item.value} to={`/admin/certification/${item.value}`}>
            前往 {item.label} 信息审核
          </Link>
        ))}
      </Space>
    )
  }
  const requestedVendor = searchParams.get('vendor')
  const initialVendor = allowed.some(item => item.value === requestedVendor)
    ? requestedVendor!
    : allowed[0].value
  return (
    <Tabs
      defaultActiveKey={initialVendor}
      items={allowed.map(item => ({
        key: item.value,
        label: item.label,
        children: <RefundWorkbench vendor={item.value} embedded />,
      }))}
    />
  )
}

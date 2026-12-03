import { Tabs, Typography } from 'antd'
import { RefundWorkbench } from '@/components/RefundWorkbench'
import { useAuth } from '@/hooks/useAuth'
import type { RefundVendor } from '@/services/refundWorkbench'

const VENDORS: Array<{ value: RefundVendor; label: string }> = [
  { value: 'h3c', label: 'H3C' },
  { value: 'nisp', label: 'NISP' },
  { value: 'renshe', label: '人社' },
  { value: 'sangfor', label: '深信服' },
]

export default function PaymentReviewPage() {
  const { permissions } = useAuth()
  const isSuper = permissions.includes('*')
  const allowed = VENDORS.filter(
    item => isSuper || permissions.includes(`${item.value}:payment_review`),
  )
  if (!allowed.length) {
    return <Typography.Text type='secondary'>当前账号没有认证流水审核权限。</Typography.Text>
  }
  return (
    <Tabs
      items={allowed.map(item => ({
        key: item.value,
        label: item.label,
        children: <RefundWorkbench vendor={item.value} embedded />,
      }))}
    />
  )
}

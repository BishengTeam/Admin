import { Suspense, useMemo } from 'react'
import { Spin, Tabs, Typography } from 'antd'
import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { PageContainer } from '@/components/PageContainer'
import { useAuth } from '@/hooks/useAuth'
import { CERT_TYPE_META, type CertType } from './components/vendors/type-registry'
import { getVendorProfile } from './components/vendors/vendor-registry'
import ProductTable from './components/shared/ProductTable'
import PlanTable from './components/shared/PlanTable'
import EnrollmentNoticeTab from './components/shared/EnrollmentNoticeTab'

const { Text } = Typography

function hasPermission(permissions: string[], code?: string) {
  return !code || permissions.includes('*') || permissions.includes(code)
}

export default function TypeWorkbench({ type: typeProp }: { type?: string }) {
  const params = useParams<{ type: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const type = typeProp ?? params.type
  const meta = CERT_TYPE_META[type as CertType]
  const profile = getVendorProfile(type as CertType)
  const { permissions } = useAuth()

  const tabs = useMemo(() => {
    const authorizedTabs = profile?.tabs.filter(tab => hasPermission(permissions, tab.permission)) ?? []
    const items = profile?.batchFirst ? [] : [
      {
        key: 'products',
        label: '认证产品',
        children: <ProductTable type={type as CertType} />,
      },
    ]

    const plansTab = {
      key: 'plans',
      label: '批次管理',
      children: (
        <PlanTable
          type={type as CertType}
          overrides={profile?.batchOverrides ? <Suspense fallback={<Spin />}><profile.batchOverrides type={type as CertType} /></Suspense> : undefined}
        />
      ),
    }
    if (hasPermission(permissions, profile?.batchPermission)) {
      if (profile?.batchFirst) items.push(plansTab)
      else items.splice(1, 0, plansTab)
    }

    if (profile) {
      for (const tab of authorizedTabs) {
        items.push({
          key: tab.key,
          label: tab.label,
          children: (
            <Suspense fallback={<div style={{ textAlign: 'center', padding: 48 }}><Spin /></div>}>
              <tab.component type={type as CertType} />
            </Suspense>
          ),
        })
      }
    }

    if (profile?.batchFirst && hasPermission(permissions, profile.productPermission)) {
      items.push({
        key: 'products',
        label: profile.productTabLabel ?? '产品设置',
        children: profile.productComponent ? (
          <Suspense fallback={<div style={{ textAlign: 'center', padding: 48 }}><Spin /></div>}>
            <profile.productComponent type={type as CertType} />
          </Suspense>
        ) : (
          <ProductTable type={type as CertType} />
        ),
      })
    }

    const infoPermission = type ? {
      h3c: 'h3c:info_review',
      nisp: 'nisp:info_review',
      renshe: 'renshe:info_review',
      sangfor: 'sangfor:info_review',
    }[type] : undefined
    if (hasPermission(permissions, infoPermission)) items.push({ key: 'notice', label: '报名须知', children: <EnrollmentNoticeTab key={type} type={type as CertType} /> })
    return items
  }, [type, profile, permissions])

  if (!meta) return <Navigate to='/admin/certification' replace />

  const paymentOnly = Boolean(
    type
    && permissions.includes(`${type}:payment_review`)
    && !permissions.includes(`${type}:info_review`)
    && !permissions.includes('*'),
  )
  if (tabs.length === 0 && paymentOnly) {
    return <Navigate to={`/admin/orders/payment-review?vendor=${type}`} replace />
  }

  return (
    <PageContainer title={type === 'renshe' ? '职业技能等级认证' : `${meta.label}认证`}>
      {tabs.length === 0 ? (
        <Text type='secondary'>当前账号没有该厂商的访问权限</Text>
      ) : (
        <Tabs items={tabs} activeKey={tabs.some(tab => tab.key === searchParams.get('tab')) ? searchParams.get('tab')! : tabs[0]?.key} onChange={key => setSearchParams({ tab: key })} />
      )}
    </PageContainer>
  )
}

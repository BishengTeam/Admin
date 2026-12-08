import { useMemo } from 'react'
import { Tabs } from 'antd'
import { useSearchParams } from 'react-router-dom'
import { PageContainer } from '@/components/PageContainer'
import { useAuth } from '@/hooks/useAuth'
import AgreementTemplates from '@/pages/agreementTemplates'
import DocumentManagement from '@/pages/operations/documents'

type TabKey = 'documents' | 'agreements'

/**
 * 文档管理：协议模板 + 文档资源合并页（2026-12-08）。
 * 协议是需用户签署的法务文本（带版本），文档是按 key 被小程序/报名表单引用的 PDF；
 * 两者数据与接口各自独立，这里只做菜单层收敛，页签内各自渲染原页面。
 */
export default function DocumentsCenter() {
  const { permissions } = useAuth()
  const [params, setParams] = useSearchParams()

  const tabs = useMemo(() => {
    const can = (code: string) => permissions.includes('*') || permissions.includes(code)
    const items: Array<{ key: TabKey; label: string; children: React.ReactNode }> = []
    // 文档资源是默认页签，保持原「文档管理」的进入体验
    if (can('document:read')) {
      items.push({ key: 'documents', label: '文档资源', children: <DocumentManagement embedded /> })
    }
    if (can('content:list')) {
      items.push({ key: 'agreements', label: '协议模板', children: <AgreementTemplates embedded /> })
    }
    return items
  }, [permissions])

  const requested = params.get('tab')
  const activeKey = requested && tabs.some((item) => item.key === requested)
    ? requested
    : params.get('renshe_product_id') && tabs.some((item) => item.key === 'documents')
      ? 'documents'
      : tabs[0]?.key

  const handleChange = (key: string) => {
    const next = new URLSearchParams(params)
    next.set('tab', key)
    setParams(next, { replace: true })
  }

  return (
    <PageContainer title="文档管理">
      <Tabs activeKey={activeKey} onChange={handleChange} items={tabs} />
    </PageContainer>
  )
}

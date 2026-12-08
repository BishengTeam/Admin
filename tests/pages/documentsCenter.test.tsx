import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import DocumentsCenter from '@/pages/content/documents'

const mocks = vi.hoisted(() => ({ permissions: ['document:read', 'content:list'] }))

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ permissions: mocks.permissions }),
}))

vi.mock('@/pages/agreementTemplates', () => ({
  default: () => <div>agreement-panel</div>,
}))

vi.mock('@/pages/operations/documents', () => ({
  default: () => <div>document-panel</div>,
}))

function renderAt(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <DocumentsCenter />
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  mocks.permissions = ['document:read', 'content:list']
})

describe('documents center tabs', () => {
  it('merges agreements and document resources into one page', () => {
    renderAt('/admin/content/documents')

    expect(screen.getByText('文档管理')).toBeTruthy()
    expect(screen.getByRole('tab', { name: '文档资源' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: '协议模板' })).toBeTruthy()
    // 默认展示文档资源
    expect(screen.getByText('document-panel')).toBeTruthy()
  })

  it('opens the agreements tab from the legacy redirect query', () => {
    renderAt('/admin/content/documents?tab=agreements')

    expect(screen.getByText('agreement-panel')).toBeTruthy()
  })

  it('keeps the renshe deep link on the document resources tab', () => {
    renderAt('/admin/content/documents?renshe_product_id=12')

    expect(screen.getByText('document-panel')).toBeTruthy()
  })

  it('hides tabs the administrator cannot read', () => {
    mocks.permissions = ['content:list']
    renderAt('/admin/content/documents')

    expect(screen.getByRole('tab', { name: '协议模板' })).toBeTruthy()
    expect(screen.queryByRole('tab', { name: '文档资源' })).toBeNull()
    expect(screen.getByText('agreement-panel')).toBeTruthy()
  })
})

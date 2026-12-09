import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { adminRoutes } from '@/routes'
import { buildMenuItems, findActiveRoute } from '@/layouts/AdminLayout'

describe('admin-managed operational documents', () => {
  it('merges agreements and document resources into one documents page', () => {
    const documents = findActiveRoute('content/documents', adminRoutes)!

    expect(documents.meta?.title).toBe('文档管理')
    // 协议模板（content:list）与文档资源（document:read）共用同一入口
    expect(documents.meta?.permissions).toEqual(['document:read', 'content:list'])
  })

  it('keeps legacy agreement and document URLs as hidden redirects', () => {
    const legacyDocument = findActiveRoute('operations/documents', adminRoutes)!
    const legacyAgreement = findActiveRoute('content/agreement-templates', adminRoutes)!
    const legacyAgreementTop = findActiveRoute('agreement-templates', adminRoutes)!

    expect(legacyDocument.meta?.hidden).toBe(true)
    expect(legacyAgreement.meta?.hidden).toBe(true)
    expect(legacyAgreementTop.meta?.hidden).toBe(true)
  })

  it('lists one documents entry and hides the jobs menu', () => {
    const superMenu = buildMenuItems(adminRoutes, ['*'], true, 'super_admin') as Array<{
      key: string
      children?: Array<{ key: string }>
    }>
    const contentChildren = superMenu
      .find((item) => item.key === 'content-operations')
      ?.children?.map((item) => item.key)

    expect(contentChildren).toEqual([
      'content/documents',
      'operations/homepage',
      'operations/gzh-articles',
      'operations/training',
      'operations/activities',
      'operations/yingcai',
      'operations/competitions',
    ])
    expect(contentChildren).not.toContain('operations/jobs')
    // 2026-12-09 换证改走外部登记表，证书置换中心菜单同样隐藏
    expect(contentChildren).not.toContain('operations/cert-exchange')
  })

  it('shows the merged page for either document or agreement permission', () => {
    const keysFor = (permissions: string[]) => {
      const menu = buildMenuItems(adminRoutes, permissions, true, 'cert_admin') as Array<{
        key: string
        children?: Array<{ key: string }>
      }>
      return menu
        .find((item) => item.key === 'content-operations')
        ?.children?.map((item) => item.key)
    }

    expect(keysFor(['document:read'])).toEqual(['content/documents'])
    expect(keysFor(['content:list'])).toEqual(['content/documents'])
  })

  it('uses a PDF-only OSS upload flow rather than image cropping', () => {
    const page = readFileSync(
      resolve(process.cwd(), 'src/pages/operations/documents/index.tsx'),
      'utf8',
    )
    const service = readFileSync(resolve(process.cwd(), 'src/services/document.ts'), 'utf8')

    expect(page).toContain("accept: '.pdf,application/pdf'")
    expect(page).toContain("file.name.toLowerCase().endsWith('.pdf')")
    expect(page).toContain("file.type === 'application/pdf'")
    expect(page).toContain('MAX_PDF_BYTES = 20 * 1024 * 1024')
    expect(page).not.toContain('ImageUpload')
    expect(page).not.toContain('CoverCropper')
    expect(service).toContain("'/admin/documents'")
    expect(service).toContain('`/admin/documents/${id}/file`')
  })

  it('shows fixed mini-program scenes in agreement-template-style cards', () => {
    const page = readFileSync(
      resolve(process.cwd(), 'src/pages/operations/documents/index.tsx'),
      'utf8',
    )
    const stylesheet = readFileSync(
      resolve(process.cwd(), 'src/pages/operations/documents/index.module.css'),
      'utf8',
    )

    expect(page).toContain("value: 'h3c_student_xuexin_guide'")
    expect(page).toContain('H3C报名表单 / 学生材料')
    expect(page).toContain("value: 'nisp_education_report_guide'")
    expect(page).toContain('NISP报名表单 / 二级学籍报告')
    expect(page).toContain("value: 'nisp_level2_application_form'")
    expect(page).toContain('NISP报名表单 / 二级申请表')
    expect(page).toContain('小程序固定入口')
    expect(page).toContain('小程序入口文案')
    expect(page).toContain('小程序入口会保留并提示联系管理员')
    expect(stylesheet).toContain('.shelf')
    expect(stylesheet).toContain('.coverRegion')
    expect(stylesheet).toContain('aspect-ratio: 3 / 4')
    expect(page).not.toContain('<Table')
  })
})

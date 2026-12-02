import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')

describe('NISP batch display content', () => {
  it('exposes description and registration notice in the batch editor', () => {
    const overrides = read('src/pages/certification/components/vendors/nisp/BatchOverrides.tsx')
    expect(overrides).toContain("name='description'")
    expect(overrides).toContain("name='registration_notice'")
    expect(overrides).toContain('registration_notice: text(values.registration_notice)')
    expect(overrides).toContain("key: 'content'")
    expect(overrides).toContain('编辑展示内容')
    expect(overrides).toContain('contentOnly')
    expect(overrides).toContain('保存展示内容')
  })

  it('passes both content fields through the batch service', () => {
    const service = read('src/services/nisp.ts')
    expect(service).toContain('description?: string | null')
    expect(service).toContain('registration_notice?: string | null')
  })

  it('no longer exposes the holiday tab for NISP', () => {
    const registry = read('src/pages/certification/components/vendors/vendor-registry.ts')
    const nispBlock = registry.slice(registry.indexOf("type: 'nisp'"), registry.indexOf("type: 'renshe'"))
    expect(nispBlock).not.toContain("key: 'holidays'")
  })

  it('explains the shared vendor-level attachment scope for NISP', () => {
    const manager = read('src/pages/certification/components/shared/CertAttachmentManager.tsx')
    expect(manager).toContain("vendor === 'nisp' && scope === 'vendor'")
    expect(manager).toContain('NISP 一级与二级共用厂商级附件')
  })
})

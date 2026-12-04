import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const readFile = (path: string) =>
  readFileSync(resolve(process.cwd(), path), 'utf8')

function walk(dir: string): string[] {
  return readdirSync(resolve(process.cwd(), dir), { withFileTypes: true }).flatMap(
    entry => {
      const path = `${dir}/${entry.name}`
      return entry.isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(entry.name) ? [path] : []
    },
  )
}

describe('certification product vendors', () => {
  it('removes dead export tabs and shows an empty workbench state', () => {
    expect(
      existsSync('src/pages/certification/components/vendors/h3c/ExportTab.tsx'),
    ).toBe(false)
    expect(
      existsSync('src/pages/certification/components/vendors/renshe/ExportTab.tsx'),
    ).toBe(false)
    const workbench = readFile('src/pages/certification/TypeWorkbench.tsx')
    expect(workbench).toContain('tabs.length === 0')
    expect(workbench).toContain('当前账号没有该厂商的访问权限')
  })

  it('contains no legacy renshe:export permission key', () => {
    expect(
      walk('src').some(path => readFile(path).includes('renshe:export')),
    ).toBe(false)
  })

  it('keeps product management in sync with backend vendor types', () => {
    const registry = readFile('src/pages/certification/components/vendors/type-registry.ts')
    const vendors = readFile('src/pages/certification/components/vendors/vendor-registry.ts')
    const routes = readFile('src/routes.tsx')

    expect(registry).toContain("export const CERT_TYPES = ['h3c', 'nisp', 'sangfor', 'renshe'] as const")
    expect(registry).toContain("nisp: { label: 'NISP'")
    expect(registry).toContain("sangfor: { label: '深信服'")
    expect(vendors).toContain("type: 'sangfor'")
    expect(vendors).not.toContain('requiresProductFilter')
    expect(vendors).not.toContain('fixedProductCode')
    expect(readFile('src/pages/certification/TypeWorkbench.tsx'))
      .not.toContain('certProductService')
    expect(readFile('src/pages/certification/TypeWorkbench.tsx'))
    expect(readFile('src/pages/certification/components/shared/ProductTable.tsx'))
      .toContain("导入产品目录")
    expect(readFile('src/services/certProduct.ts'))
      .toContain("'/admin/cert-products/catalog/import'")
    expect(routes).toContain("path: 'sangfor'")
    expect(routes).toContain("<TypeWorkbench type='sangfor' />")
  })

  it('uses consistent batch-first navigation labels for certification workbenches', () => {
    const vendors = readFile('src/pages/certification/components/vendors/vendor-registry.ts')

    for (const vendor of ['h3c', 'nisp', 'renshe']) {
      const profile = vendors.slice(
        vendors.indexOf(`type: '${vendor}'`),
        vendors.indexOf('type:', vendors.indexOf(`type: '${vendor}'`) + 10),
      )
      expect(profile).toContain('batchFirst: true')
      expect(profile).toContain("label: '退款管理'")
    }
  })
})

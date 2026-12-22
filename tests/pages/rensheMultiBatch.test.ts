import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CertificationPlan, CertificationPlanProject } from '@/types/certification'
import { groupPlanProjects, hydrateProjectManager } from '@/pages/certification/components/vendors/renshe/multiBatchState'
import { rensheDisplayValue } from '@/utils/renshe'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')

describe('renshe multi-project batch editor', () => {
  it('hydrates an open project manager with the silently refreshed batch', () => {
    const plan = (id: number, name: string) => ({ id, name } as CertificationPlan)
    expect(hydrateProjectManager(null, [plan(1, '新名称')])).toBeNull()
    expect(hydrateProjectManager(plan(1, '旧名称'), [plan(1, '新名称')])?.name).toBe('新名称')
    const current = plan(2, '其他批次')
    expect(hydrateProjectManager(current, [plan(1, '新名称')])).toBe(current)
  })

  it('formats professional years with two decimals', () => {
    expect(rensheDisplayValue('reporting_info.occupation_years', 11.9)).toBe('11.90 年')
    expect(rensheDisplayValue('reporting_info.occupation_years', '11.906')).toBe('11.91 年')
    expect(rensheDisplayValue('form_data.eligibility_snapshot.effective_years', '11.906666')).toBe('11.91 年')
    const review = read('src/pages/certification/components/vendors/renshe/ApplicationReviewContent.tsx')
    expect(review).toContain('rensheDisplayValue(key, item)')
  })

  it('groups declaration type snapshots under one project and level for shared price and active state', () => {
    const base = {
      product_id: 7, product_code: 'RS-TEST', product_name: '信息安全管理员',
      skill_level: '中级工', price_cents: 18000, sort_order: 0, is_active: true,
      updated_at: '2026-12-22T00:00:00Z',
    }
    const rows = ['学历型', '工龄型', '复合型'].map((type, index) => ({
      ...base, id: index + 1, config_id: 20 + index,
      config: { application_types: [type] },
    })) as CertificationPlanProject[]
    const groups = groupPlanProjects(rows)
    expect(groups).toHaveLength(1)
    expect(groups[0].rows.map(row => row.config?.application_types[0])).toEqual(['学历型', '工龄型', '复合型'])
    expect(groups[0].price_cents).toBe(18000)
    expect(groups[0].is_active).toBe(true)
  })

  it('creates a new single-project batch with multiple declaration types through the multi-batch endpoint', () => {
    const source = read('src/pages/certification/components/vendors/renshe/BatchOverrides.tsx')
    expect(source).toContain('singleProjectToMulti')
    expect(source).toContain('createMultiBatch')
    expect(source).toContain('groupPlanProjects(editingPlan?.projects ?? [])')
  })

  it('edits registration notice for single and multi batches', () => {
    const source = read('src/pages/certification/components/vendors/renshe/BatchOverrides.tsx')
    expect(source).toContain("name=\"registration_notice\"")
    expect(source).toContain('registration_notice: values.registration_notice?.trim() || null')
    expect(source).toContain('registration_notice: plan.registration_notice || undefined')
  })

  it('published multi batches can edit the allowed batch fields without changing projects', () => {
    const source = read('src/pages/certification/components/vendors/renshe/BatchOverrides.tsx')
    expect(source).toContain('publishedMulti')
    expect(source).toContain('已发布批次的项目集合与价格已锁定')
    expect(source).toContain('updateMultiBatch(editingPlan.id, payload)')
  })

  it('project price can be edited from the project manager', () => {
    const source = read('src/pages/certification/components/vendors/renshe/BatchOverrides.tsx')
    expect(source).toContain('function ProjectPriceInput')
    expect(source).toContain('saveProjectPrice')
    expect(source).toContain('price_cents: priceCents')
    expect(source).toContain('if (!saved) setValue(project.price_cents / 100)')
  })

  it('project switches require confirmation and serialize while saving', () => {
    const source = read('src/pages/certification/components/vendors/renshe/BatchOverrides.tsx')
    expect(source).toContain('确认下架')
    expect(source).toContain('projectSaving')
    expect(source).toContain('projectRequest')
    expect(source).toContain('disabled={projectSaving}')
  })

  it('closed-registration batches keep the allowed edit entry until finalize', () => {
    const source = read('src/pages/certification/components/vendors/renshe/BatchOverrides.tsx')
    expect(source).toContain("['published', 'registration_closed'].includes(plan.status)")
  })

  it('closing the project manager cancels in-flight update display', () => {
    const source = read('src/pages/certification/components/vendors/renshe/BatchOverrides.tsx')
    expect(source).toContain('closeProjectManager')
    expect(source).toContain('projectRequest.current += 1')
    expect(source).toContain('projectWriteLock')
    expect(source).toContain('loadPlans(true)')
  })
})

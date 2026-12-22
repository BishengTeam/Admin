import type { CertificationPlan, CertificationPlanProject } from '@/types/certification'

export interface PlanProjectGroup {
  key: string
  id: number
  product_id: number
  product_name: string
  skill_level: string | null
  price_cents: number
  is_active: boolean
  rows: CertificationPlanProject[]
}

/**
 * 同一项目同一等级的多个申报类型快照共享一个价格与上下架开关。
 * 项目管理按该分组展示，保存时再逐行更新现有批次项目接口。
 */
export function groupPlanProjects(rows: CertificationPlanProject[]): PlanProjectGroup[] {
  const groups = new Map<string, PlanProjectGroup>()
  for (const row of rows) {
    const key = `${row.product_id}:${row.skill_level ?? ''}`
    const existing = groups.get(key)
    if (existing) {
      existing.rows.push(row)
      existing.price_cents = Math.min(existing.price_cents, row.price_cents)
      existing.is_active = existing.is_active && row.is_active
      continue
    }
    groups.set(key, {
      key,
      id: row.id,
      product_id: row.product_id,
      product_name: row.product_name,
      skill_level: row.skill_level ?? null,
      price_cents: row.price_cents,
      is_active: row.is_active,
      rows: [row],
    })
  }
  return Array.from(groups.values())
}

/**
 * 静默刷新后水合仍打开的项目管理弹窗。
 * 只按批次 ID 替换数据，不重新打开已关闭的弹窗，也不切换到其他批次。
 */
export function hydrateProjectManager(
  current: CertificationPlan | null,
  rows: CertificationPlan[],
): CertificationPlan | null {
  if (!current) return null
  return rows.find(item => item.id === current.id) ?? current
}

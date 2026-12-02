import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')

describe('NISP reschedule and audit entry points', () => {
  const source = read('src/pages/certification/components/vendors/nisp/BatchOverrides.tsx')

  it('offers reschedule only for published/closed batches', () => {
    expect(source).toContain("key: 'reschedule'")
    expect(source).toContain("['published', 'registration_closed'].includes(row.plan_status)")
    expect(source).toContain('reschedulePreview')
  })

  it('requires a reason and confirms enrolled candidates', () => {
    expect(source).toContain("name='confirm_enrolled'")
    expect(source).toContain("name='reason'")
    expect(source).toContain('请填写官方改期依据')
    expect(source).toContain("name='reopen_registration'")
    expect(source).toContain('rescheduleBatch')
  })

  it('exposes a read-only change history drawer', () => {
    expect(source).toContain("key: 'audit'")
    expect(source).toContain('变更记录')
    expect(source).toContain('batchAudit')
    expect(source).toContain('auditSummaryText')
  })
})

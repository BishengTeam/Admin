import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { timestampChanged } from '@/pages/certification/components/vendors/nisp/batchContent'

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
    expect(source).toContain('auditTotal')
    expect(source).toContain("pageSizeOptions: ['20', '50', '100', '200']")
  })

  it('compares reschedule timestamps semantically', () => {
    expect(timestampChanged(
      '2026-12-10T16:00:00.000Z',
      '2026-12-10T16:00:00Z',
    )).toBe(false)
    expect(timestampChanged(
      '2026-12-10T17:00:00.000Z',
      '2026-12-10T16:00:00Z',
    )).toBe(true)
    expect(timestampChanged(null, '2026-12-10T16:00:00Z')).toBe(true)
  })

  it('renders location and impact details in audit summaries', () => {
    expect(source).toContain('考试地点 ${String(before.exam_location')
    expect(source).toContain('有效报名 ${summary.active_registrations}')
    expect(source).toContain('已支付 ${summary.paid_registrations}')
    expect(source).toContain("'已重新开放报名'")
  })
})

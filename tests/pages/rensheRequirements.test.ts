import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')

describe('renshe client requirement updates', () => {
  it('uses the confirmed certification page title', () => {
    expect(read('src/pages/certification/TypeWorkbench.tsx')).toContain("type === 'renshe' ? '职业技能等级认证'")
  })

  it('shows recycle-bin delete for every project status with history-preserving wording', () => {
    const source = read('src/pages/certification/components/vendors/renshe/ProjectTable.tsx')
    expect(source).toContain("canWrite && <ConfirmButton type='link' size='small' danger title='删除报考项目'")
    expect(source).toContain('30 个自然日内可在回收站恢复')
    expect(source).toContain('已有批次、报名、订单等历史数据保留')
    expect(source).not.toContain("item.status === 'disabled' || (item.status === 'draft' && item.batch_count === 0)")
  })

  it('uses teacher WeChat labels without group expiry fields', () => {
    const source = read('src/components/ConsultationGroupDialog.tsx')
    expect(source).toContain('负责老师微信')
    expect(source).toContain('负责老师微信二维码')
    expect(source).not.toContain('咨询群')
    expect(source).not.toContain('expires_at')
  })

  it('uses the three participant type labels', () => {
    const source = read('src/utils/renshe.ts')
    expect(source).toContain("student: '院校学生'")
    expect(source).toContain("enterprise: '企业职工'")
    expect(source).toContain("social: '社会人员'")
  })

  it('uses 职业技能等级认证 instead of 人社认证 in the admin UI', () => {
    expect(read('src/core/constants.tsx')).toContain("label: '职业技能等级认证'")
    expect(read('src/pages/certification/components/vendors/type-registry.ts')).toContain("renshe: { label: '职业技能等级认证'")
    expect(read('src/utils/renshe.ts')).not.toContain('人社认证')
    expect(read('src/pages/certification/components/shared/ProductTable.tsx')).toContain("typeMeta.label.endsWith('认证')")
  })
})

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import ProjectTable from '@/pages/certification/components/vendors/renshe/ProjectTable'
import { rensheService } from '@/services/renshe'
import type { RensheCapabilities, RensheProject } from '@/types/rensheProject'
import { combinations } from '../fixtures/rensheCombinations'

vi.mock('@/hooks/usePermission', () => ({ usePermission: () => true }))
vi.mock('@/components/ImageUpload', () => ({ ImageUpload: () => <div>封面上传</div> }))
vi.mock('@/services/renshe', () => ({ rensheService: { listProjects: vi.fn(), projectCapabilities: vi.fn(), createProject: vi.fn(), updateProject: vi.fn(), deleteProject: vi.fn(), uploadCommitmentTemplate: vi.fn(), downloadCommitmentTemplate: vi.fn() } }))

const currentMaterials = [
  { kind: 'id_card_front', name: '身份证正面', required: true, extensions: ['.jpg', '.jpeg'], max_count: 1 },
  { kind: 'id_card_back', name: '身份证背面', required: true, extensions: ['.jpg', '.jpeg'], max_count: 1 },
  { kind: 'portrait', name: '人像照片（二寸免冠照片）', required: true, extensions: ['.jpg', '.jpeg'], max_count: 1 },
  { kind: 'social_security_proof', name: '社保缴费证明', required: true, extensions: ['.pdf'], max_count: 1 },
  { kind: 'xuexin_registration', name: '学信网电子注册表', required: true, extensions: ['.pdf'], max_count: 1 },
  { kind: 'education_proof', name: '学历证明', required: true, extensions: ['.jpg', '.jpeg'], max_count: 1 },
  { kind: 'vocational_qualification_certificate', name: '职业资格证书', required: true, extensions: ['.jpg', '.jpeg'], max_count: 1 },
  { kind: 'professional_title_certificate', name: '职称证书', required: true, extensions: ['.jpg', '.jpeg'], max_count: 1 },
  { kind: 'commitment_letter', name: '承诺书', required: true, extensions: ['.jpg', '.jpeg', '.pdf'], max_count: 1 },
]
const currentConfig: RensheProject['config'] = {
  selection_id: 'information_security:4:学历型',
  occupation_name: '信息安全管理员', occupation_code: '4-04-04-02', skill_level: '中级工', export_skill_level: '四级',
  exam_types: ['新考'], application_types: ['学历型'], qualification_rule: 'related_major_graduated_degree_v1',
  education_levels: ['secondary_vocational', 'technical_school', 'vocational_high', 'higher_vocational', 'associate', 'bachelor', 'master', 'doctorate'],
  form_fields: ['contact_phone', 'mailing_address', 'email'], materials: currentMaterials,
  export_template: 'renshe_graduated_v1', field_mapping: {}, attachment_layout: 'flat',
  institution_types: ['technical', 'vocational', 'general_higher'], reporting_policy: { contract_version: 2 },
  commitment_template: null,
}
const legacyConfig: RensheProject['config'] = {
  ...currentConfig,
  qualification_rule: 'related_major_current_graduating_student',
  education_levels: ['bachelor'],
  materials: [{ kind: 'student_card', name: '学生证', required: true, extensions: ['.jpg'], max_count: 1 }],
  export_template: 'renshe_registration_v1', attachment_layout: 'by_candidate',
  institution_types: undefined, reporting_policy: undefined,
}
const project: RensheProject = { id: 1, code: 'RS-INTERNAL', chinese_name: '信息安全中级项目', description: '', home_cover_url: null, status: 'available', config_id: 10, version: 1, config: legacyConfig, validation_errors: [], batch_count: 2 }
const capabilities: RensheCapabilities = {
  default_config: currentConfig,
  templates: { current: { label: '当前固定25列报名信息模板', columns: ['real_name', 'id_card_number'] } },
  material_names: Object.fromEntries(currentMaterials.map(item => [item.kind, item.name])),
  form_fields: currentConfig.form_fields,
  qualification_rules: { related_major_current_graduating_student: '历史规则', related_major_graduated_degree_v1: '已毕业学历型' },
  admission_requirements: {
    scope: {
      occupation_name: '信息安全管理员', occupation_code: '4-04-04-02', skill_level: '中级工', export_skill_level: '四级',
      application_types: ['学历型'], exam_types: ['新考'], qualification_rule: 'related_major_graduated_degree_v1',
    },
    form_sections: ['本人实名信息', '毕业学历信息', '联系信息', '报送模板要求的其他实际信息'],
    education_options: [{ value: 'bachelor', label: '大学本科' }],
    institution_types: [{ value: 'general_higher', label: '普通高等学校' }],
    materials: currentMaterials.map(item => ({ ...item, max_size_bytes: 10 * 1024 * 1024 })),
    notes: ['文化程度选项用于如实填报，不代表自动符合资格。'],
  },
}
capabilities.supported_programs = [{
  occupation_name: currentConfig.occupation_name, occupation_code: currentConfig.occupation_code,
  skill_level: currentConfig.skill_level, export_skill_level: currentConfig.export_skill_level,
  config: currentConfig, admission_requirements: capabilities.admission_requirements!,
}]
project.admission_requirements = {
  ...capabilities.admission_requirements!,
  scope: { ...capabilities.admission_requirements!.scope, qualification_rule: legacyConfig.qualification_rule },
  form_sections: ['本人实名信息', '学生资料', '联系信息'],
  materials: legacyConfig.materials.map(item => ({ ...item, max_size_bytes: 10 * 1024 * 1024 })),
}

async function chooseProgram(name = '信息安全管理员', level = '四级／中级工') {
  fireEvent.mouseDown(screen.getByLabelText('职业／工种'))
  fireEvent.click(await screen.findByText(name, { selector: '.ant-select-item-option-content' }))
  fireEvent.mouseDown(screen.getByLabelText('技能等级'))
  fireEvent.click(await screen.findByText(level, { selector: '.ant-select-item-option-content' }))
}

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', { writable: true, value: vi.fn().mockImplementation(() => ({ matches: false, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() })) })
  global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  const getComputedStyle = window.getComputedStyle
  window.getComputedStyle = element => getComputedStyle(element)
})
beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(rensheService.listProjects).mockResolvedValue([project])
  vi.mocked(rensheService.projectCapabilities).mockResolvedValue(capabilities)
  vi.mocked(rensheService.createProject).mockResolvedValue({ ...project, status: 'draft' })
  vi.mocked(rensheService.updateProject).mockResolvedValue(project)
})
afterEach(cleanup)

describe('人社报考项目管理', () => {
  it('uses current combination rules directly and sends all adapted declaration types', async () => {
    const selected = combinations.find(item => item.selection_id === 'information_security:4:学历型')!
    const template = { filename: 'commitment_test.pdf', original_filename: '承诺书.pdf', sha256: 'a'.repeat(64) }
    const draft: RensheProject = {
      ...project, status: 'draft', batch_count: 0, version: 2,
      config: { ...selected.config, selection_id: undefined, commitment_template: template },
    }
    vi.mocked(rensheService.listProjects).mockResolvedValue([draft])
    vi.mocked(rensheService.projectCapabilities).mockResolvedValue({ ...capabilities, combinations })
    render(<MemoryRouter><ProjectTable /></MemoryRouter>)
    await screen.findByText('信息安全中级项目')
    fireEvent.click(screen.getByRole('button', { name: '编辑' }))
    expect(screen.queryByRole('button', { name: '使用当前规则' })).toBeNull()
    expect(screen.queryByText(/历史资格与材料配置/)).toBeNull()
    expect(screen.getByRole('button', { name: '保存并启用' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: '保存并启用' }))
    await waitFor(() => expect(rensheService.updateProject).toHaveBeenCalledWith(draft.id, expect.objectContaining({
      selection_ids: [
        'information_security:4:工龄型',
        'information_security:4:复合型',
        'information_security:4:学历型',
      ],
      expected_version: 2,
      status: 'available',
    })))
    expect(selected.selection_id).toBe('information_security:4:学历型')
  })
  it('previews current requirements for the selected adapted combination', async () => {
    const selected = combinations.find(item => item.selection_id === 'human_resources:4:学历型')!
    const pending: RensheProject = {
      ...project, status: 'draft', batch_count: 0,
      config: { ...selected.config, qualification_rule: 'unadapted', materials: [], form_fields: [], education_levels: [], institution_types: [] },
      admission_requirements: { ...selected.admission_requirements, scope: { ...selected.admission_requirements.scope, qualification_rule: 'unadapted' }, materials: [] },
    }
    vi.mocked(rensheService.listProjects).mockResolvedValue([pending])
    vi.mocked(rensheService.projectCapabilities).mockResolvedValue({ ...capabilities, combinations })
    render(<MemoryRouter><ProjectTable /></MemoryRouter>)
    await screen.findByText('信息安全中级项目')
    fireEvent.click(screen.getByRole('button', { name: '编辑' }))
    expect(screen.getAllByText('一寸白底近期证件照（≤500 KB）').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/职业：企业人力资源管理师/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/该组合材料、资格及审核规则尚未适配/)).toBeNull()
  })
  it('uses the selected new trade requirements and identifier rather than the global default', async () => {
    vi.mocked(rensheService.projectCapabilities).mockResolvedValue({ ...capabilities, combinations })
    render(<MemoryRouter><ProjectTable /></MemoryRouter>)
    await screen.findByText('信息安全中级项目')
    fireEvent.click(screen.getByRole('button', { name: /新增项目/ }))
    fireEvent.change(await screen.findByLabelText('项目名称'), { target: { value: '人力资源四级学历型' } })
    await chooseProgram('企业人力资源管理师')
    expect(screen.getAllByText(/职业：企业人力资源管理师/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/相关专业：.*劳动与社会保障/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/相关专业：.*网络空间安全/)).toBeNull()
    expect(screen.getAllByText(/职业代码：4-07-03-04/).length).toBeGreaterThan(0)
    expect(screen.queryByLabelText('申报类型')).toBeNull()
    expect(screen.getByRole('button', { name: '保存并启用' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))
    await waitFor(() => expect(rensheService.createProject).toHaveBeenCalledTimes(1))
    expect(vi.mocked(rensheService.createProject).mock.calls[0][0]).toMatchObject({
      selection_ids: [
        'human_resources:4:工龄型',
        'human_resources:4:复合型',
        'human_resources:4:学历型',
      ],
      status: 'draft',
    })
  })
  it('saves a sourced pending combination by identifier and cannot enable it', async () => {
    vi.mocked(rensheService.projectCapabilities).mockResolvedValue({ ...capabilities, combinations })
    render(<MemoryRouter><ProjectTable /></MemoryRouter>)
    await screen.findByText('信息安全中级项目')
    fireEvent.click(screen.getByRole('button', { name: /新增项目/ }))
    fireEvent.change(await screen.findByLabelText('项目名称'), { target: { value: '证书与工龄草稿' } })
    await chooseProgram('网络与信息安全管理员／信息安全管理员', '二级／技师')
    expect(screen.getByRole('button', { name: '保存并启用' })).toBeDisabled()
    expect(screen.getByText(/该组合材料、资格及审核规则尚未适配/)).toBeTruthy()
    expect(screen.queryByText('一寸白底近期证件照（≤500 KB）')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))
    await waitFor(() => expect(rensheService.createProject).toHaveBeenCalledTimes(1))
    const payload = vi.mocked(rensheService.createProject).mock.calls[0][0]
    expect(payload).toMatchObject({ selection_ids: ['information_security:2:复合型'], status: 'draft' })
    expect(payload).not.toHaveProperty('config')
    expect(payload).not.toHaveProperty('occupation_code')
  })

  it('auto-selects only the declaration types supported by the chosen level', async () => {
    vi.mocked(rensheService.projectCapabilities).mockResolvedValue({ ...capabilities, combinations })
    render(<MemoryRouter><ProjectTable /></MemoryRouter>)
    await screen.findByText('信息安全中级项目')
    fireEvent.click(screen.getByRole('button', { name: /新增项目/ }))
    fireEvent.change(await screen.findByLabelText('项目名称'), { target: { value: '低等级草稿' } })
    await chooseProgram('网络与信息安全管理员／信息安全管理员')
    fireEvent.mouseDown(screen.getByLabelText('技能等级'))
    fireEvent.click(await screen.findByText('五级／初级工', { selector: '.ant-select-item-option-content' }))
    expect(screen.queryByLabelText('申报类型')).toBeNull()
    expect(await screen.findByText(/本等级当前自动开放：工龄型/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))
    await waitFor(() => expect(rensheService.createProject).toHaveBeenCalledTimes(1))
    expect(vi.mocked(rensheService.createProject).mock.calls[0][0]).toMatchObject({
      selection_ids: ['information_security:5:工龄型'],
    })
  })
  it('shows current requirements when editing product information and template', async () => {
    const template = { filename: `commitment_${'c'.repeat(64)}.pdf`, sha256: 'c'.repeat(64), original_filename: '确认承诺书.pdf' }
    vi.mocked(rensheService.uploadCommitmentTemplate).mockResolvedValue(template)
    vi.mocked(rensheService.projectCapabilities).mockResolvedValue({ ...capabilities, combinations })
    render(<MemoryRouter><ProjectTable /></MemoryRouter>)
    await screen.findByText('信息安全中级项目')
    fireEvent.click(screen.getByRole('button', { name: '编辑' }))
    expect(await screen.findByText('报考要求（只读）')).toBeTruthy()
    expect(screen.getAllByText(/文化程度为如实填报选项/).length).toBeGreaterThan(0)
    expect(screen.queryByText('学生资料')).toBeNull()
    expect(screen.getAllByText(/社保缴费证明/).length).toBeGreaterThan(0)
    expect(screen.getByLabelText('职业／工种')).toBeDisabled()
    expect(screen.getByLabelText('技能等级')).toBeDisabled()
    fireEvent.change(screen.getByLabelText('项目名称'), { target: { value: '修改名称' } })
    expect(screen.getByRole('link', { name: '前往文档管理' })).toHaveAttribute('href', `/admin/content/documents?renshe_product_id=${project.id}`)
    expect(screen.queryByLabelText('资格校验规则')).toBeNull()
    expect(screen.queryByLabelText('支持的考试类型')).toBeNull()
    expect(screen.queryByLabelText('允许的文化程度')).toBeNull()
    expect(screen.queryByRole('checkbox', { name: /必填/ })).toBeNull()
    expect(screen.getByRole('dialog').querySelector('input[type=file]')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))
    await waitFor(() => expect(rensheService.updateProject).toHaveBeenCalledTimes(1))
    const [id, payload] = vi.mocked(rensheService.updateProject).mock.calls[0]
    expect(id).toBe(project.id)
    expect(payload.chinese_name).toBe('修改名称')
    expect(payload).not.toHaveProperty('occupation_code')
    expect(payload).not.toHaveProperty('skill_level')
    expect(payload).not.toHaveProperty('config')
    expect(payload).not.toHaveProperty('commitment_template')
    expect(payload.selection_ids).toEqual([
      'information_security:4:工龄型',
      'information_security:4:复合型',
      'information_security:4:学历型',
    ])
  })

  it('requires an explicit adapted occupation and level and sends selection without global default config', async () => {
    vi.mocked(rensheService.projectCapabilities).mockResolvedValue({ ...capabilities, combinations })
    render(<MemoryRouter><ProjectTable /></MemoryRouter>)
    await screen.findByText('信息安全中级项目')
    fireEvent.click(screen.getByRole('button', { name: /新增项目/ }))
    const name = await screen.findByLabelText('项目名称')
    fireEvent.change(name, { target: { value: '新报考项目' } })
    expect(screen.queryByLabelText('产品编码')).toBeNull()
    expect(screen.getByLabelText('职业／工种')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))
    expect(await screen.findByText('请选择已适配的职业／工种')).toBeTruthy()
    expect(rensheService.createProject).not.toHaveBeenCalled()
    await chooseProgram('网络与信息安全管理员／信息安全管理员')
    expect((await screen.findAllByText(/职业：信息安全管理员/)).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))
    await waitFor(() => expect(rensheService.createProject).toHaveBeenCalledTimes(1))
    const payload = vi.mocked(rensheService.createProject).mock.calls[0][0]
    expect(payload.chinese_name).toBe('新报考项目')
    expect(payload.status).toBe('draft')
    expect(payload).not.toHaveProperty('code')
    expect(payload.selection_ids).toEqual([
      'information_security:4:工龄型',
      'information_security:4:复合型',
      'information_security:4:学历型',
    ])
    expect(payload).not.toHaveProperty('application_type')
    expect(payload).not.toHaveProperty('occupation_code')
    expect(payload).not.toHaveProperty('skill_level')
    expect(payload).not.toHaveProperty('config')
  })

  it('uses each adapted selection for scope and clears the previous level when occupation changes', async () => {
    const second = { ...currentConfig, occupation_name: '测试已适配职业', occupation_code: 'test-second', skill_level: '高级工', export_skill_level: '三级' }
    vi.mocked(rensheService.projectCapabilities).mockResolvedValue({ ...capabilities, supported_programs: [
      ...capabilities.supported_programs!,
      { ...second, config: second, admission_requirements: { ...capabilities.admission_requirements!, scope: { ...capabilities.admission_requirements!.scope, ...second } } },
    ] })
    render(<MemoryRouter><ProjectTable /></MemoryRouter>)
    await screen.findByText('信息安全中级项目')
    fireEvent.click(screen.getByRole('button', { name: /新增项目/ }))
    fireEvent.change(await screen.findByLabelText('项目名称'), { target: { value: '另一个报考项目' } })
    await chooseProgram('测试已适配职业', '三级／高级工')
    expect(await screen.findByText(/职业：测试已适配职业/)).toBeTruthy()
    fireEvent.mouseDown(screen.getByLabelText('职业／工种'))
    fireEvent.click(await screen.findByText('信息安全管理员', { selector: '.ant-select-item-option-content' }))
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))
    expect(await screen.findByText('请选择该职业支持的技能等级')).toBeTruthy()
    expect(rensheService.createProject).not.toHaveBeenCalled()
  })

  it('groups levels under the occupation even when each level has a different reporting code', async () => {
    const higher = { ...currentConfig, selection_id: 'test:3:学历型', occupation_code: 'same-occupation-higher-code', skill_level: '高级工', export_skill_level: '三级' }
    vi.mocked(rensheService.projectCapabilities).mockResolvedValue({ ...capabilities, supported_programs: [
      ...capabilities.supported_programs!,
      { ...higher, config: higher, admission_requirements: { ...capabilities.admission_requirements!, scope: { ...capabilities.admission_requirements!.scope, ...higher } } },
    ] })
    render(<MemoryRouter><ProjectTable /></MemoryRouter>)
    await screen.findByText('信息安全中级项目')
    fireEvent.click(screen.getByRole('button', { name: /新增项目/ }))
    fireEvent.change(await screen.findByLabelText('项目名称'), { target: { value: '另一等级项目' } })
    await chooseProgram('信息安全管理员', '三级／高级工')
    expect(await screen.findByText(/职业：信息安全管理员（高级工，导出等级：三级）/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))
    await waitFor(() => expect(rensheService.createProject).toHaveBeenCalledTimes(1))
    expect(vi.mocked(rensheService.createProject).mock.calls[0][0].selection_ids).toContain(higher.selection_id)
  })

  it('allows enabling a project without a commitment template', async () => {
    vi.mocked(rensheService.projectCapabilities).mockResolvedValue({ ...capabilities, combinations })
    render(<MemoryRouter><ProjectTable /></MemoryRouter>)
    await screen.findByText('信息安全中级项目')
    fireEvent.click(screen.getByRole('button', { name: /新增项目/ }))
    fireEvent.change(await screen.findByLabelText('项目名称'), { target: { value: '无承诺书模板项目' } })
    await chooseProgram('网络与信息安全管理员／信息安全管理员')
    expect(screen.getByText(/未配置承诺书模板（可选）/)).toBeTruthy()
    expect(screen.getByRole('button', { name: '保存并启用' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: '保存并启用' }))
    await waitFor(() => expect(rensheService.createProject).toHaveBeenCalledWith(expect.objectContaining({
      status: 'available',
      selection_ids: [
        'information_security:4:工龄型',
        'information_security:4:复合型',
        'information_security:4:学历型',
      ],
    })))
  })

  it('shows the server validation reason and keeps the editor open', async () => {
    vi.mocked(rensheService.updateProject).mockRejectedValue(new Error('导出模板需要适配'))
    render(<MemoryRouter><ProjectTable /></MemoryRouter>)
    await screen.findByText('信息安全中级项目')
    fireEvent.click(screen.getByRole('button', { name: '编辑' }))
    const template = { filename: `commitment_${'d'.repeat(64)}.pdf`, sha256: 'd'.repeat(64), original_filename: '确认承诺书.pdf' }
    vi.mocked(rensheService.uploadCommitmentTemplate).mockResolvedValue(template)
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))
    expect(await screen.findByText('导出模板需要适配')).toBeTruthy()
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('offers delete to recycle bin for an available project and refreshes the list', async () => {
    render(<MemoryRouter><ProjectTable /></MemoryRouter>)
    await screen.findByText('信息安全中级项目')
    fireEvent.click(screen.getByRole('button', { name: /删\s*除/ }))
    expect(await screen.findByText(/30 个自然日内可在回收站恢复/)).toBeInTheDocument()
    const okButton = document.querySelector('.ant-popover:not(.ant-popover-hidden) .ant-btn-primary')
    expect(okButton).not.toBeNull()
    fireEvent.click(okButton!)
    await waitFor(() => expect(rensheService.deleteProject).toHaveBeenCalledWith(project.id))
    await waitFor(() => expect(rensheService.listProjects).toHaveBeenCalledTimes(2))
  })
})

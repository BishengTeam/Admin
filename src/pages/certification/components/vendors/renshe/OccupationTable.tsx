import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, Checkbox, Collapse, Form, Input, InputNumber, message, Modal, Popconfirm, Select, Space, Switch, Table, Tag, Typography } from 'antd'
import type { CollapseProps } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { rensheService } from '@/services/renshe'
import { usePermission } from '@/hooks/usePermission'
import type { RensheOccupation, RensheOccupationPath, RensheOccupationTemplates, RensheOccupationTemplatePath } from '@/types/rensheProject'

const STATUS: Record<string, { label: string; color: string }> = {
  draft: { label: '草稿', color: 'default' },
  available: { label: '可用', color: 'green' },
  disabled: { label: '已停用', color: 'red' },
}

function pathFromTemplate(template: RensheOccupationTemplatePath, enabled?: boolean): RensheOccupationPath {
  return {
    grade: template.grade,
    application_type: template.application_type,
    path_key: template.path_key,
    label: template.label,
    condition_text: template.condition_text,
    export_condition_text: null,
    materials: template.materials.map(item => ({ ...item, extensions: [...item.extensions] })),
    review_checks: template.review_checks.map(item => ({ ...item })),
    enabled: enabled ?? template.grade !== 5,
  }
}

function pathsPayload(paths: Record<string, RensheOccupationPath>, templates: RensheOccupationTemplates) {
  return templates.paths.map(template => {
    const current = paths[template.path_key]
    return {
      grade: template.grade,
      application_type: template.application_type,
      path_key: template.path_key,
      condition_text: current?.condition_text || '',
      export_condition_text: current?.export_condition_text || null,
      materials: (current?.materials || []).map(item => ({ ...item, max_count: 1 })),
      review_checks: current?.review_checks || [],
      enabled: Boolean(current?.enabled),
    }
  })
}

export default function OccupationTable() {
  const canWrite = usePermission('renshe:info_review')
  const [items, setItems] = useState<RensheOccupation[]>([])
  const [templates, setTemplates] = useState<RensheOccupationTemplates | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<RensheOccupation | null>(null)
  const [paths, setPaths] = useState<Record<string, RensheOccupationPath>>({})
  const [form] = Form.useForm()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [list, meta] = await Promise.all([rensheService.listOccupations(), rensheService.occupationTemplates()])
      setItems(list)
      setTemplates(meta)
    } catch (error) { message.error(error instanceof Error ? error.message : '加载职业工种目录失败') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  const materialSpecs = useMemo(() => Object.fromEntries((templates?.material_specs || []).map(item => [item.kind, item])), [templates])

  const edit = (item: RensheOccupation | null) => {
    if (!templates) return
    setEditing(item)
    const next: Record<string, RensheOccupationPath> = {}
    for (const template of templates.paths) {
      const existing = item?.paths.find(path => path.path_key === template.path_key)
      next[template.path_key] = existing ? {
        ...existing,
        materials: existing.materials.map(material => ({ ...material, extensions: [...material.extensions] })),
        review_checks: existing.review_checks.map(check => ({ ...check })),
      } : pathFromTemplate(template)
    }
    setPaths(next)
    form.resetFields()
    form.setFieldsValue(item ? {
      occupation_title: item.occupation_title,
      occupation_name: item.occupation_name,
      official_code: item.official_code,
      related_majors: item.related_majors,
      related_occupations: item.related_occupations,
      institution_types: item.institution_types,
    } : { institution_types: ['technical', 'vocational', 'general_higher'] })
    setOpen(true)
  }

  const updatePath = (key: string, patch: Partial<RensheOccupationPath>) => {
    setPaths(previous => ({ ...previous, [key]: { ...previous[key], ...patch } }))
  }
  const updateMaterial = (key: string, index: number, patch: Partial<RensheOccupationPath['materials'][number]>) => {
    setPaths(previous => {
      const current = previous[key]
      const materials = current.materials.map((item, position) => position === index ? {
        ...item, ...patch,
        max_bytes: Math.max(1, Math.min(Number(patch.max_bytes ?? item.max_bytes), materialSpecs[patch.kind ?? item.kind]?.max_bytes ?? item.max_bytes)),
      } : item)
      return { ...previous, [key]: { ...current, materials } }
    })
  }
  const addMaterial = (key: string) => {
    const current = paths[key]
    const used = new Set(current.materials.map(item => item.kind))
    const spec = (templates?.material_specs || []).find(item => !used.has(item.kind))
    if (!spec) { message.info('系统支持的材料类型已全部添加'); return }
    updatePath(key, { materials: [...current.materials, { kind: spec.kind, name: spec.name, required: true, extensions: [...spec.extensions], max_bytes: spec.max_bytes, max_count: 1 }] })
  }
  const updateCheck = (key: string, index: number, patch: { label?: string; description?: string }) => {
    const current = paths[key]
    updatePath(key, { review_checks: current.review_checks.map((item, position) => position === index ? { ...item, ...patch } : item) })
  }

  const save = async (status: RensheOccupation['status']) => {
    if (!templates) return
    let values: Record<string, unknown>
    try { values = await form.validateFields() } catch { return }
    setSaving(true)
    try {
      const payload = {
        occupation_title: String(values.occupation_title).trim(),
        occupation_name: String(values.occupation_name).trim(),
        official_code: String(values.official_code).trim(),
        related_majors: String(values.related_majors || ''),
        related_occupations: String(values.related_occupations || ''),
        institution_types: values.institution_types || [],
        status,
        paths: pathsPayload(paths, templates),
      }
      if (editing) await rensheService.updateOccupation(editing.id, payload)
      else await rensheService.createOccupation(payload)
      message.success(status === 'available' ? '职业工种已保存并启用' : '职业工种草稿已保存')
      setOpen(false)
      await load()
    } catch (error) { message.error(error instanceof Error ? error.message : '保存职业工种失败') }
    finally { setSaving(false) }
  }

  const changeStatus = async (item: RensheOccupation, status: RensheOccupation['status']) => {
    if (!templates) return
    try {
      const map = Object.fromEntries(item.paths.map(path => [path.path_key, path]))
      await rensheService.updateOccupation(item.id, {
        occupation_title: item.occupation_title, occupation_name: item.occupation_name,
        official_code: item.official_code, related_majors: item.related_majors,
        related_occupations: item.related_occupations, institution_types: item.institution_types,
        status, paths: pathsPayload(map, templates),
      })
      message.success(status === 'available' ? '已启用' : '已停用，新项目不能再选择该工种')
      await load()
    } catch (error) { message.error(error instanceof Error ? error.message : '更新状态失败') }
  }

  const columns = [
    { title: '职业名称', dataIndex: 'occupation_title', ellipsis: true },
    { title: '工种名称', dataIndex: 'occupation_name', ellipsis: true },
    { title: '职业编码', dataIndex: 'official_code', width: 130 },
    { title: '配置状态', dataIndex: 'status', width: 100, render: (value: string) => <Tag color={STATUS[value]?.color}>{STATUS[value]?.label}</Tag> },
    {
      title: '已启用路径', width: 280,
      render: (_: unknown, item: RensheOccupation) => item.paths.filter(path => path.enabled).map(path => path.label || `${path.grade}级·${path.application_type}`).join('；') || <Typography.Text type='secondary'>未启用任何路径</Typography.Text>,
    },
    {
      title: '操作', width: 220,
      render: (_: unknown, item: RensheOccupation) => <Space size={0}>
        <Button type='link' size='small' onClick={() => edit(item)}>{canWrite ? '编辑' : '查看'}</Button>
        {canWrite && item.status === 'available' && <Popconfirm title='停用后新项目不能选择该工种，历史项目和批次不受影响' onConfirm={() => changeStatus(item, 'disabled')}><Button type='link' size='small' danger>停用</Button></Popconfirm>}
        {canWrite && item.status === 'disabled' && <Popconfirm title='重新启用后新项目可选择该工种' onConfirm={() => changeStatus(item, 'available')}><Button type='link' size='small'>启用</Button></Popconfirm>}
        {canWrite && item.status === 'draft' && item.ever_available === false && <Popconfirm title='确认删除这个从未启用过的草稿工种？' onConfirm={async () => { try { await rensheService.deleteOccupation(item.id); message.success('草稿已删除'); await load() } catch (error) { message.error(error instanceof Error ? error.message : '删除失败') } }}><Button type='link' size='small' danger>删除</Button></Popconfirm>}
      </Space>,
    },
  ]

  const pathCollapse = (templates?.paths || []).map(template => {
    const current = paths[template.path_key]
    if (!current) return null
    return {
      key: template.path_key,
      label: <Space><Switch size='small' checked={current.enabled} disabled={!canWrite} onChange={checked => updatePath(template.path_key, { enabled: checked })} /><Typography.Text strong>{template.label}</Typography.Text><Tag>{template.qualification_rule}</Tag></Space>,
      children: <Space direction='vertical' style={{ width: '100%' }} size={12}>
        <div>
          <Typography.Text>申报条件文案</Typography.Text>
          <Input.TextArea rows={2} disabled={!canWrite} value={current.condition_text} onChange={event => updatePath(template.path_key, { condition_text: event.target.value })} />
        </div>
        <div>
          <Typography.Text>导出“申报条件”列文案（留空则同上）</Typography.Text>
          <Input.TextArea rows={2} disabled={!canWrite} value={current.export_condition_text || ''} onChange={event => updatePath(template.path_key, { export_condition_text: event.target.value })} />
        </div>
        <div>
          <Typography.Text strong>材料清单</Typography.Text>
          <Space direction='vertical' style={{ width: '100%', marginTop: 8 }} size={8}>
            {current.materials.map((material, index) => {
              const spec = materialSpecs[material.kind]
              return <Space key={`${material.kind}-${index}`} wrap align='center'>
                <Select style={{ width: 200 }} disabled={!canWrite} value={material.kind} options={(templates?.material_specs || []).map(item => ({ value: item.kind, label: item.name }))} onChange={kind => {
                  const nextSpec = materialSpecs[kind]
                  const used = new Set(current.materials.filter((_, position) => position !== index).map(item => item.kind))
                  if (used.has(kind)) { message.warning('材料类型不能重复'); return }
                  updateMaterial(template.path_key, index, { kind, name: nextSpec?.name || kind, extensions: nextSpec ? [...nextSpec.extensions] : material.extensions, max_bytes: nextSpec?.max_bytes || material.max_bytes })
                }} />
                <Input style={{ width: 240 }} disabled={!canWrite} placeholder='材料显示名称' value={material.name} onChange={event => updateMaterial(template.path_key, index, { name: event.target.value })} />
                <Checkbox disabled={!canWrite} checked={material.required} onChange={event => updateMaterial(template.path_key, index, { required: event.target.checked })}>必交</Checkbox>
                <Select mode='multiple' style={{ minWidth: 150 }} disabled={!canWrite} value={material.extensions} options={(spec?.extensions || material.extensions).map(ext => ({ value: ext, label: ext }))} onChange={extensions => updateMaterial(template.path_key, index, { extensions })} />
                <InputNumber min={1} max={(spec?.max_bytes || material.max_bytes) / 1024} disabled={!canWrite} value={Math.max(1, Math.round(material.max_bytes / 1024))} addonAfter='KB' onChange={value => { if (value) updateMaterial(template.path_key, index, { max_bytes: Math.round(Number(value) * 1024) }) }} />
                {canWrite && <Button type='link' danger size='small' onClick={() => updatePath(template.path_key, { materials: current.materials.filter((_, position) => position !== index) })}>移除</Button>}
              </Space>
            })}
            {canWrite && <Button size='small' icon={<PlusOutlined />} onClick={() => addMaterial(template.path_key)}>添加材料</Button>}
          </Space>
        </div>
        <div>
          <Typography.Text strong>初审检查项</Typography.Text>
          <Space direction='vertical' style={{ width: '100%', marginTop: 8 }} size={8}>
            {current.review_checks.map((check, index) => <Space key={`${check.key}-${index}`} wrap>
              <Input style={{ width: 180 }} disabled={!canWrite} placeholder='检查项名称' value={check.label} onChange={event => updateCheck(template.path_key, index, { label: event.target.value })} />
              <Input.TextArea rows={1} style={{ width: 460 }} disabled={!canWrite} placeholder='审核说明' value={check.description} onChange={event => updateCheck(template.path_key, index, { description: event.target.value })} />
              {canWrite && <Button type='link' danger size='small' onClick={() => updatePath(template.path_key, { review_checks: current.review_checks.filter((_, position) => position !== index) })}>移除</Button>}
            </Space>)}
            {canWrite && <Button size='small' icon={<PlusOutlined />} onClick={() => updatePath(template.path_key, { review_checks: [...current.review_checks, { key: `check_${Date.now().toString(36)}_${current.review_checks.length}`, label: '资格核验', description: '' }] })}>添加检查项</Button>}
          </Space>
        </div>
      </Space>,
    }
  }).filter(Boolean) as CollapseProps['items']

  return <>
    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, gap: 16, flexWrap: 'wrap' }}>
      <Space>
        {canWrite && <Button type='primary' icon={<PlusOutlined />} disabled={!templates} onClick={() => edit(null)}>新增职业工种</Button>}
        <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load()}>刷新</Button>
      </Space>
      <Typography.Text type='secondary'>共 {items.length} 个职业工种；启用后可在“产品设置 → 新增项目”中选择</Typography.Text>
    </div>
    <Table rowKey='id' columns={columns} dataSource={items} loading={loading} size='middle' pagination={{ pageSize: 20, showSizeChanger: true }} scroll={{ x: 1100 }} />
    <Modal title={editing ? `编辑职业工种 · ${editing.occupation_name}` : '新增职业工种'} open={open} onCancel={() => setOpen(false)} width={1000} destroyOnClose styles={{ body: { maxHeight: 'calc(100vh - 220px)', overflowY: 'auto', paddingRight: 8 } }} footer={<Space>
      <Button onClick={() => setOpen(false)}>取消</Button>
      {canWrite && !editing?.ever_available && <Button loading={saving} onClick={() => void save('draft')}>保存草稿</Button>}
      {canWrite && <Button type='primary' loading={saving} onClick={() => void save('available')}>保存并启用</Button>}
    </Space>}>
      <Form form={form} layout='vertical' disabled={!canWrite} style={{ marginTop: 8 }}>
        <Space wrap size={16} align='start'>
          <Form.Item name='occupation_title' label='职业名称' rules={[{ required: true, message: '请输入职业名称' }]}><Input style={{ width: 260 }} disabled={Boolean(editing?.identity_locked)} /></Form.Item>
          <Form.Item name='occupation_name' label='工种名称' rules={[{ required: true, message: '请输入工种名称' }]}><Input style={{ width: 260 }} disabled={Boolean(editing?.identity_locked)} /></Form.Item>
          <Form.Item name='official_code' label='职业编码' rules={[{ required: true, message: '请输入职业编码' }, { pattern: /^\d+(?:-\d+)+$/, message: '格式示例：4-04-04-02' }]}><Input style={{ width: 180 }} disabled={Boolean(editing?.identity_locked)} /></Form.Item>
        </Space>
        <Form.Item name='related_majors' label='相关专业范围（学历型路径必填）'><Input.TextArea rows={2} /></Form.Item>
        <Form.Item name='related_occupations' label='相关职业（工龄、证书或职称路径必填）'><Input.TextArea rows={2} /></Form.Item>
        <Form.Item name='institution_types' label='学历型允许的院校类型'><Checkbox.Group options={(templates?.institution_types || []).map(item => ({ value: item.value, label: item.label }))} /></Form.Item>
        <Typography.Paragraph type='secondary'>申报门槛（年限、年龄、证书或学历判断）沿用系统固定规则；这里配置的是条件文案、材料、初审检查项和导出文案。修改只影响新项目和新批次，历史批次与报名版本不变。</Typography.Paragraph>
        <Typography.Title level={5}>申报路径配置</Typography.Title>
        <Collapse items={pathCollapse} bordered={false} />
      </Form>
    </Modal>
  </>
}

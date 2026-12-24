import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import ProductTable from '@/pages/certification/components/shared/ProductTable'
import { message } from 'antd'

const mocks = vi.hoisted(() => ({ list: vi.fn(), getCatalog: vi.fn(), create: vi.fn(), update: vi.fn(), importCatalog: vi.fn(), remove: vi.fn() }))
vi.mock('@/services/certProduct', () => ({ certProductService: mocks }))
vi.mock('@/hooks/usePermission', () => ({ usePermission: () => true }))
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ admin: { role: 'super_admin' } }) }))
vi.mock('@/components/ImageUpload', () => ({ ImageUpload: () => <div>封面上传</div> }))

const catalogItem = {
  id: 0, type: 'sangfor', code: 'SCSA-T', name: '安全技术认证工程师', instantiated: false, prices: [],
  duration_minutes: null, question_count: null, total_score: null, pass_score: null,
  cert_validity_years: null, prerequisite: null, remark: null,
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.list.mockResolvedValue({ items: [], total: 0, page: 1, page_size: 20 })
  mocks.getCatalog.mockResolvedValue([catalogItem])
  mocks.create.mockResolvedValue({})
  mocks.update.mockResolvedValue({})
  mocks.remove.mockResolvedValue(undefined)
  vi.spyOn(message, 'success').mockImplementation(() => (() => {}) as ReturnType<typeof message.success>)
  const native = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation(element => native(element))
  Object.defineProperty(window, 'matchMedia', { writable: true, value: vi.fn(() => ({ matches: false, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() })) })
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('uses a full-width Sangfor direction selector and omits an empty catalog metadata panel', async () => {
  render(<ProductTable type='sangfor' />)
  fireEvent.click(screen.getByRole('button', { name: /新增产品/ }))
  const direction = await screen.findByLabelText('报考方向')
  expect(direction.closest('.ant-col-24')).not.toBeNull()
  expect(screen.queryByRole('button', { name: /自定义编码/ })).toBeNull()
  expect(screen.getByText('请选择报考方向')).toBeTruthy()
  fireEvent.mouseDown(direction)
  fireEvent.click(await screen.findByText('SCSA-T · 安全技术认证工程师'))
  await waitFor(() => expect(screen.getByLabelText('名称')).toHaveValue('安全技术认证工程师'))
  expect(screen.queryByRole('note', { name: '产品目录信息' })).toBeNull()
})

it('retains populated metadata and the custom-code layout for H3C', async () => {
  mocks.getCatalog.mockResolvedValue([{ ...catalogItem, type: 'h3c', code: 'GB0-192', name: 'H3C网络工程师', duration_minutes: 60 }])
  render(<ProductTable type='h3c' />)
  fireEvent.click(screen.getByRole('button', { name: /新增产品/ }))
  const code = await screen.findByLabelText('产品编码')
  expect(code.closest('.ant-col-16')).not.toBeNull()
  expect(screen.getByRole('button', { name: /自定义编码/ })).toBeTruthy()
  fireEvent.mouseDown(code)
  fireEvent.click(await screen.findByText('GB0-192 · H3C网络工程师'))
  expect(await screen.findByRole('note', { name: '产品目录信息' })).toHaveTextContent('时长 60 分钟')
})

const historicalPrices = [{ user_type: 'student', price_cents: 50000 }, { user_type: 'normal', price_cents: 120000 }]
const h3cCatalog = { ...catalogItem, id: 17, type: 'h3c', code: 'GB0-192', name: 'H3C网络工程师', prices: historicalPrices }

it('creates an H3C product without product prices or hidden price fields', async () => {
  mocks.getCatalog.mockResolvedValue([h3cCatalog])
  render(<ProductTable type='h3c' />)
  expect(screen.queryByRole('columnheader', { name: '普通价' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /新增产品/ }))
  fireEvent.mouseDown(await screen.findByLabelText('产品编码'))
  fireEvent.click(await screen.findByText('GB0-192 · H3C网络工程师'))
  expect(screen.queryByLabelText('学生价')).toBeNull()
  expect(screen.queryByLabelText('普通价')).toBeNull()
  expect(screen.queryByText('价格配置（元）')).toBeNull()
  // v2 价格在产品级维护
  fireEvent.click(screen.getByRole('button', { name: /^创\s*建$/ }))
  await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce())
  const payload = mocks.create.mock.calls[0][0]
  expect(payload).toMatchObject({ type: 'h3c', code: 'GB0-192', chinese_name: 'H3C网络工程师' })
  for (const key of ['prices', 'student_price_yuan', 'normal_price_yuan']) expect(payload).not.toHaveProperty(key)
})

it('saves H3C display changes without sending an empty price list that disables historical prices', async () => {
  const product = { id: 1, code: 'GB0-192', type: 'h3c', name: 'h3cne', chinese_name: 'H3C网络工程师',
    is_active: true, description: '', home_cover_url: null, prices: historicalPrices }
  mocks.list.mockResolvedValue({ items: [product], total: 1, page: 1, page_size: 20 })
  mocks.getCatalog.mockResolvedValue([h3cCatalog])
  render(<ProductTable type='h3c' />)
  fireEvent.click(await screen.findByRole('button', { name: '编辑' }))
  fireEvent.change(screen.getByLabelText('名称'), { target: { value: '新的产品展示名称' } })
  fireEvent.click(screen.getByRole('button', { name: /^保\s*存$/ }))
  await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce())
  expect(mocks.update.mock.calls[0][0]).toBe('GB0-192')
  const payload = mocks.update.mock.calls[0][1]
  expect(payload).toMatchObject({ chinese_name: '新的产品展示名称' })
  for (const key of ['prices', 'student_price_yuan', 'normal_price_yuan']) expect(payload).not.toHaveProperty(key)
  expect(product.prices).toEqual(historicalPrices)
})

const batchPricedVendors = [
  { type: 'nisp', code: 'NISP-1', name: 'NISP一级', selector: '产品编码' },
  { type: 'sangfor', code: 'SCSA-T', name: '安全技术认证工程师', selector: '报考方向' },
] as const

it.each(batchPricedVendors)('creates a $type product without writing historical catalog prices', async vendor => {
  mocks.getCatalog.mockResolvedValue([{ ...h3cCatalog, type: vendor.type, code: vendor.code, name: vendor.name }])
  render(<ProductTable type={vendor.type} />)
  expect(screen.queryByRole('columnheader', { name: '普通价' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /新增产品/ }))
  fireEvent.mouseDown(await screen.findByLabelText(vendor.selector))
  fireEvent.click(await screen.findByText(`${vendor.code} · ${vendor.name}`))
  expect(screen.getByLabelText('名称')).toHaveValue(vendor.name)
  expect(screen.queryByLabelText('学生价')).toBeNull()
  expect(screen.queryByLabelText('普通价')).toBeNull()
  expect(screen.queryByText('价格配置（元）')).toBeNull()
  expect(screen.queryByText(/产品级为默认价/)).toBeNull()
  // v2 价格在产品级维护
  fireEvent.click(screen.getByRole('button', { name: /^创\s*建$/ }))
  await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce())
  const payload = mocks.create.mock.calls[0][0]
  expect(payload).toMatchObject({ type: vendor.type, code: vendor.code, chinese_name: vendor.name })
  for (const key of ['prices', 'student_price_yuan', 'normal_price_yuan']) expect(payload).not.toHaveProperty(key)
})

it.each(batchPricedVendors)('saves $type display changes without clearing historical product prices', async vendor => {
  const product = { id: 1, code: vendor.code, type: vendor.type, name: 'vendor-product', chinese_name: vendor.name,
    is_active: true, description: '', home_cover_url: null, prices: historicalPrices }
  mocks.list.mockResolvedValue({ items: [product], total: 1, page: 1, page_size: 20 })
  mocks.getCatalog.mockResolvedValue([{ ...h3cCatalog, type: vendor.type, code: vendor.code, name: vendor.name }])
  render(<ProductTable type={vendor.type} />)
  expect(screen.queryByRole('columnheader', { name: '普通价' })).toBeNull()
  fireEvent.click(await screen.findByRole('button', { name: '编辑' }))
  expect(screen.queryByLabelText('学生价')).toBeNull()
  expect(screen.queryByLabelText('普通价')).toBeNull()
  expect(screen.queryByText(/产品级为默认价/)).toBeNull()
  fireEvent.change(screen.getByLabelText('名称'), { target: { value: `${vendor.name} · 新介绍` } })
  fireEvent.click(screen.getByRole('button', { name: /^保\s*存$/ }))
  await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce())
  expect(mocks.update.mock.calls[0][0]).toBe(vendor.code)
  const payload = mocks.update.mock.calls[0][1]
  expect(payload).toMatchObject({ chinese_name: `${vendor.name} · 新介绍` })
  for (const key of ['prices', 'student_price_yuan', 'normal_price_yuan']) expect(payload).not.toHaveProperty(key)
})

it('explains that imported reference prices do not change batch fees', async () => {
  mocks.importCatalog.mockResolvedValue({ created_count: 1, updated_count: 2, price_upserted_count: 3 })
  const { container } = render(<ProductTable type='h3c' />)
  expect(screen.getByRole('button', { name: /导入产品目录/ })).toBeTruthy()
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [new File(['fixture'], '产品目录.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })] } })
  await waitFor(() => expect(mocks.importCatalog).toHaveBeenCalledOnce())
  await waitFor(() => expect(message.success).toHaveBeenCalledWith('产品目录已导入：新增 1 项，更新 2 项。表内价格仅作历史参考，报名费用请在批次中设置。'))
})

it('provides the H3C product catalog import template next to the import action', async () => {
  render(<ProductTable type='h3c' />)
  await waitFor(() => expect(mocks.getCatalog).toHaveBeenCalled())
  const link = screen.getByRole('link', { name: /下载导入模板/ })
  expect(link).toHaveAttribute('href', '/templates/h3c-product-catalog-template.xlsx')
  expect(link).toHaveAttribute('download', '新华三认证产品导入模板.xlsx')
})

it('does not show the H3C template download for other certification types', async () => {
  mocks.getCatalog.mockResolvedValue([])
  render(<ProductTable type='sangfor' />)
  await waitFor(() => expect(mocks.getCatalog).toHaveBeenCalled())
  expect(screen.queryByRole('link', { name: /下载导入模板/ })).toBeNull()
})

it.each([
  { type: 'h3c', code: 'GB0-192', label: 'H3C网络工程师' },
  { type: 'nisp', code: 'NISP-1', label: 'NISP一级' },
  { type: 'sangfor', code: 'SCSA-T', label: '安全技术认证工程师' },
] as const)('offers delete to recycle bin for every $type product', async ({ type, code, label }) => {
  const product = {
    id: 1, code, type, name: code.toLowerCase().replace(/-/g, '_'), chinese_name: label,
    is_active: true, description: '', home_cover_url: null, prices: historicalPrices,
  }
  mocks.list.mockResolvedValue({ items: [product], total: 1, page: 1, page_size: 20 })
  render(<ProductTable type={type} />)
  expect(await screen.findByText(label)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /删\s*除/ }))
  expect(await screen.findByText(/30 个自然日内可在回收站恢复/)).toBeInTheDocument()
  const okButton = document.querySelector('.ant-popover:not(.ant-popover-hidden) .ant-btn-primary')
  expect(okButton).not.toBeNull()
  fireEvent.click(okButton!)
  await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith(code))
  await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2))
})

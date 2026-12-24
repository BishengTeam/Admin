import { beforeEach, describe, expect, it, vi } from 'vitest'

const http = {
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}

vi.mock('@/core/request', () => ({ http }))

beforeEach(() => {
  vi.clearAllMocks()
  http.post.mockResolvedValue(undefined)
})

describe('cert product admin service', () => {
  it('deletes a product through the recycle-bin endpoint', async () => {
    const { certProductService } = await import('@/services/certProduct')
    await certProductService.remove('GB0-192')
    expect(http.post).toHaveBeenCalledWith('/admin/cert-products/GB0-192/delete')
  })
})

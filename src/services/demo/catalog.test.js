import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoCatalogApi } from './catalog.js'
import { resetDb } from './db.js'
import { SEED_CATEGORIES, SEED_PRODUCTS } from '../../data/seed-data.js'

const catalog = createDemoCatalogApi()

describe('demo catalog', () => {
  beforeEach(() => {
    resetDb()
  })

  it('returns every seeded category with product counts', async () => {
    const categories = await catalog.listCategories()
    expect(categories).toHaveLength(SEED_CATEGORIES.length)
    expect(categories.every((c) => typeof c.product_count === 'number')).toBe(true)
    const total = categories.reduce((sum, c) => sum + c.product_count, 0)
    expect(total).toBe(SEED_PRODUCTS.length)
  })

  it('paginates products and reports the full total', async () => {
    const page1 = await catalog.listProducts({ page: 1, pageSize: 12 })
    expect(page1.items).toHaveLength(Math.min(12, SEED_PRODUCTS.length))
    expect(page1.total).toBe(SEED_PRODUCTS.length)
    const page2 = await catalog.listProducts({ page: 2, pageSize: 12 })
    expect(page2.total).toBe(SEED_PRODUCTS.length)
    if (SEED_PRODUCTS.length > 12) {
      expect(page2.items.length).toBeGreaterThan(0)
      expect(page2.items[0].id).not.toBe(page1.items[0].id)
    }
  })

  it('sorts by price ascending', async () => {
    const { items } = await catalog.listProducts({ sort: 'price_asc', pageSize: 100 })
    for (let i = 1; i < items.length; i += 1) {
      expect(items[i].price).toBeGreaterThanOrEqual(items[i - 1].price)
    }
  })

  it('computes availability statuses from inventory', async () => {
    const { loadDb, saveDb } = await import('./db.js')
    const all = await catalog.listProducts({ pageSize: 100 })
    const target = all.items[0]
    const db = loadDb()
    db.inventory.find((i) => i.product_id === target.id).physical_stock = 0
    saveDb(db)

    const { items } = await catalog.listProducts({ availability: 'out_of_stock', pageSize: 100 })
    expect(items.some((p) => p.id === target.id)).toBe(true)
    expect(items.every((p) => p.stock_status === 'out_of_stock')).toBe(true)

    const refreshed = await catalog.getProduct(target.id)
    expect(refreshed.stock_status).toBe('out_of_stock')
    expect(refreshed.available_stock).toBe(0)
  })

  it('searches by name or brand (case-insensitive)', async () => {
    const all = await catalog.listProducts({ pageSize: 100 })
    const target = all.items.find((p) => p.brand)
    const { items } = await catalog.listProducts({ q: target.brand.toUpperCase(), pageSize: 100 })
    expect(items.length).toBeGreaterThan(0)
    expect(
      items.some((p) => p.brand.toUpperCase() === target.brand.toUpperCase()),
    ).toBe(true)
  })

  it('filters featured products', async () => {
    const { items } = await catalog.listProducts({ featured: true, pageSize: 100 })
    expect(items.length).toBeGreaterThan(0)
    expect(items.every((p) => p.is_featured)).toBe(true)
  })

  it('filters by a category id', async () => {
    const categories = await catalog.listCategories()
    const category = categories[0]
    const { items } = await catalog.listProducts({ category: category.id, pageSize: 100 })
    expect(items.every((p) => p.category_id === category.id)).toBe(true)
    expect(items).toHaveLength(category.product_count)
  })

  it('throws for a missing product', async () => {
    await expect(catalog.getProduct('missing-id')).rejects.toThrow('Product not found')
  })

  it('hides archived products from getProduct', async () => {
    const all = await catalog.listProducts({ pageSize: 100 })
    const victim = all.items[0]
    const { loadDb, saveDb } = await import('./db.js')
    const db = loadDb()
    db.products.find((p) => p.id === victim.id).is_active = false
    saveDb(db)
    await expect(catalog.getProduct(victim.id)).rejects.toThrow('Product not found')
  })
})

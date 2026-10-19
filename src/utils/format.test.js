import { describe, expect, it } from 'vitest'
import {
  formatDate,
  formatDateTime,
  formatPrice,
  parsePromotions,
  relativeExpiry,
} from './format.js'

describe('formatPrice', () => {
  it('formats numbers as Philippine pesos', () => {
    expect(formatPrice(1234.5)).toContain('1,234.50')
  })

  it('falls back to zero for invalid input', () => {
    expect(formatPrice('abc')).toContain('0.00')
    expect(formatPrice(undefined)).toContain('0.00')
    expect(formatPrice(NaN)).toContain('0.00')
  })
})

describe('formatDate / formatDateTime', () => {
  it('returns an em dash for empty or invalid values', () => {
    expect(formatDate('')).toBe('—')
    expect(formatDate('not-a-date')).toBe('—')
    expect(formatDateTime(null)).toBe('—')
    expect(formatDateTime('not-a-date')).toBe('—')
  })

  it('formats a valid date', () => {
    const out = formatDate('2026-01-15T10:00:00Z')
    expect(out).toContain('2026')
    expect(out).toContain('Jan')
  })
})

describe('relativeExpiry', () => {
  it('returns empty string for missing or invalid values', () => {
    expect(relativeExpiry('')).toBe('')
    expect(relativeExpiry('nope')).toBe('')
  })

  it('reports expiry as Expired when the date is in the past', () => {
    expect(relativeExpiry(new Date(Date.now() - 60_000).toISOString())).toBe('Expired')
  })

  it('reports days when more than 48 hours remain', () => {
    const out = relativeExpiry(new Date(Date.now() + 73 * 3600_000).toISOString())
    expect(out).toBe('Expires in 3 days')
  })

  it('reports hours between 1 and 48 hours', () => {
    const out = relativeExpiry(new Date(Date.now() + 5.5 * 3600_000).toISOString())
    expect(out).toBe('Expires in 5h')
  })

  it('reports minutes when less than an hour remains', () => {
    const out = relativeExpiry(new Date(Date.now() + 30 * 60_000).toISOString())
    expect(out).toMatch(/^Expires in \d+m$/)
  })
})

describe('parsePromotions', () => {
  it('parses a JSON array string', () => {
    const out = parsePromotions('[{"title":"Sale"}]')
    expect(out).toHaveLength(1)
    expect(out[0].title).toBe('Sale')
  })

  it('passes through arrays', () => {
    expect(parsePromotions([{ title: 'A' }])).toEqual([{ title: 'A' }])
  })

  it('returns an empty array for invalid JSON or non-arrays', () => {
    expect(parsePromotions('not json')).toEqual([])
    expect(parsePromotions('{"title":"x"}')).toEqual([])
    expect(parsePromotions(undefined)).toEqual([])
  })
})

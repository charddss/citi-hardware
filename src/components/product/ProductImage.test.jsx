import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ProductImage } from './ProductImage.jsx'
import { PRODUCT_IMAGES } from '../../data/product-images.js'

const base = import.meta.env.BASE_URL || '/'
const withBase = (p) => `${base}${String(p).replace(/^\//, '')}`

describe('ProductImage', () => {
  it('serves the manifest photo for a product that has one', () => {
    const name = Object.keys(PRODUCT_IMAGES)[0]
    render(<ProductImage product={{ name, category_name: 'Hand Tools' }} />)
    expect(screen.getByRole('img')).toHaveAttribute('src', withBase(PRODUCT_IMAGES[name]))
  })

  it('prefers an explicit image_url over the manifest', () => {
    const name = Object.keys(PRODUCT_IMAGES)[0]
    render(<ProductImage product={{ name, image_url: 'https://cdn.example/x.jpg' }} />)
    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://cdn.example/x.jpg')
  })

  it('falls back to the category placeholder when no photo exists', () => {
    render(<ProductImage product={{ name: 'Unmatched Product', category_name: 'Hand Tools' }} />)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByText('Hand Tools')).toBeInTheDocument()
  })
})

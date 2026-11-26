import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from '../App.jsx'

describe('basename routing under /citihardware/', () => {
  it('renders the products page, not the 404 page', async () => {
    vi.stubEnv('BASE_URL', '/citihardware/')
    window.history.pushState({}, '', '/citihardware/products')
    render(<App />)
    expect(await screen.findByRole('heading', { name: /product catalog/i })).toBeInTheDocument()
    expect(screen.queryByText(/page not found/i)).not.toBeInTheDocument()
    vi.unstubAllEnvs()
  })

  it('renders the admin route shell, not the 404 page', async () => {
    vi.stubEnv('BASE_URL', '/citihardware/')
    window.history.pushState({}, '', '/citihardware/admin')
    render(<App />)
    expect(screen.queryByText(/page not found/i)).not.toBeInTheDocument()
    vi.unstubAllEnvs()
  })
})

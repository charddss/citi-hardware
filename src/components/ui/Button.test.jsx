import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button } from './Button.jsx'
import { StatusBadge, Badge } from './Badge.jsx'

describe('Button', () => {
  it('renders its label and handles clicks', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Reserve now</Button>)
    await userEvent.click(screen.getByRole('button', { name: 'Reserve now' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('is disabled while loading', async () => {
    const onClick = vi.fn()
    render(
      <Button loading onClick={onClick}>
        Saving
      </Button>,
    )
    const button = screen.getByRole('button', { name: /Saving/i })
    expect(button).toBeDisabled()
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('falls back to the primary variant for unknown variants', () => {
    render(<Button variant="bogus">Plain</Button>)
    const button = screen.getByRole('button', { name: 'Plain' })
    expect(button.className).toContain('bg-primary-600')
  })
})

describe('Badge / StatusBadge', () => {
  it('renders badge text with the given tone', () => {
    render(<Badge tone="warning">Low stock</Badge>)
    expect(screen.getByText('Low stock')).toHaveClass('text-amber-700')
  })

  it('maps known statuses to friendly labels', () => {
    render(<StatusBadge status="ready_for_pickup" />)
    expect(screen.getByText('Ready for Pickup')).toBeInTheDocument()
  })

  it('falls back to the raw status and neutral tone for unknown values', () => {
    render(<StatusBadge status="mystery" />)
    const node = screen.getByText('mystery')
    expect(node).toHaveClass('text-ink-700')
  })

  it('renders nothing without a status', () => {
    const { container } = render(<StatusBadge status={null} />)
    expect(container).toBeEmptyDOMElement()
  })
})

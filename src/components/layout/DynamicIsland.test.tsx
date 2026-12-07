import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DynamicIsland } from './DynamicIsland'

describe('DynamicIsland', () => {
  it('renders compact state and expands on click to show DPDP residency and quick actions', () => {
    render(
      <MemoryRouter>
        <DynamicIsland workspaceName="Acme India Ops" unreadAlerts={2} />
      </MemoryRouter>
    )

    const toggle = screen.getByRole('button', { name: /Acme India Ops/i })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('2')).toBeInTheDocument()

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(/DPDP Data Residency: India \(IN\)/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chat' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tasks' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Docs' })).toBeInTheDocument()
  })
})

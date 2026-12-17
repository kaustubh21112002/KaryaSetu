import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DynamicIsland } from './DynamicIsland'

describe('DynamicIsland', () => {
  it('renders compact state and expands on click to show quick actions', () => {
    render(
      <MemoryRouter>
        <DynamicIsland workspaceName="My Workspace" />
      </MemoryRouter>
    )

    const toggle = screen.getByRole('button', { name: /My Workspace/i })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'Chat' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tasks' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Docs' })).toBeInTheDocument()
  })

  it('renders No workspace and Create workspace only when hasWorkspace is false', () => {
    render(
      <MemoryRouter>
        <DynamicIsland workspaceName="Ignored" hasWorkspace={false} />
      </MemoryRouter>
    )

    const toggle = screen.getByRole('button', { name: /No workspace/i })
    expect(screen.getByText('No workspace')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create workspace' })).toHaveAttribute(
      'href',
      '/onboarding'
    )

    fireEvent.click(toggle)
    expect(screen.getAllByText('Create workspace').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByRole('button', { name: 'Chat' })).toBeNull()
  })

  it('shows Demo workspace label when isConfigured is false', () => {
    render(
      <MemoryRouter>
        <DynamicIsland workspaceName="My Workspace" hasWorkspace={true} isConfigured={false} />
      </MemoryRouter>
    )

    expect(screen.getByText('Demo workspace')).toBeInTheDocument()
  })

  it('shows no SLA text when there is no workspace', () => {
    render(
      <MemoryRouter>
        <DynamicIsland workspaceName="Ignored" hasWorkspace={false} isConfigured={true} />
      </MemoryRouter>
    )

    expect(screen.getByText('No workspace')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create workspace' })).toHaveAttribute(
      'href',
      '/onboarding'
    )
    expect(screen.queryByText(/SLA/i)).toBeNull()
  })
})

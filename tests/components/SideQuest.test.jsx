/* SideQuest: one row in the side-quest list. Its button opens the project
   through the real progress store, and the row shows CLEARED once explored.
   Rendered inside a <ul> because it is an <li>. The section-level axe check
   covers this row's markup. */
import { beforeEach, describe, expect, it } from 'vitest'
import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SideQuest from '../../src/components/SideQuest.jsx'
import { sideQuests } from '../../src/data/projects.js'
import { resetProgress, useProgress } from '../../src/lib/progress.js'

const project = { ...sideQuests[0], title: 'Side Fixture', summary: 'A one-line fixture summary.' }

const renderRow = () =>
  render(
    <ul>
      <SideQuest project={project} />
    </ul>
  )

beforeEach(() => {
  localStorage.clear()
  act(() => resetProgress())
})

describe('SideQuest', () => {
  // Catches a dead row, one wired to the wrong id, or one that drops its
  // summary line.
  it('shows its summary, opens its project when clicked, then shows CLEARED', async () => {
    const store = renderHook(() => useProgress())
    const { container } = renderRow()
    expect(container.querySelector('li').textContent).toContain('A one-line fixture summary.')
    expect(container.textContent).not.toContain('CLEARED')

    await userEvent.click(screen.getByRole('button', { name: /Side Fixture/ }))

    expect(store.result.current.openId).toBe(sideQuests[0].id)
    expect(container.textContent).toContain('CLEARED')
  })
})

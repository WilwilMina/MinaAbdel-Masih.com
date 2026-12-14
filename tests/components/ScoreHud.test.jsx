/* ScoreHud: the "projects explored" scoreboard in the nav. Ten segments (one
   lit per explored project, hidden from screen readers), the count as text,
   and a hint that turns into a bonus button once every project is explored.
   The chat launcher lives in ChatWidget, not here. Driven by the real
   progress store. Its axe check runs as part of Nav's. */
import { beforeEach, describe, expect, it } from 'vitest'
import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ScoreHud from '../../src/components/ScoreHud.jsx'
import { dismissBonus, openProject, resetProgress, useProgress } from '../../src/lib/progress.js'

const ALL_IDS = [
  'clarity', 'civic', 'pullup', 'apt',
  'rooted', 'stress-test', 'stock-intraday', 'ugrep', 'world-cup', 'access-control',
]

beforeEach(() => {
  localStorage.clear()
  act(() => resetProgress())
})

describe('ScoreHud', () => {
  // Catches segments that do not follow the store, a strip read aloud as ten
  // empty items, or the old chat launcher left behind in the HUD (it would
  // be a second launcher next to ChatWidget's).
  it('lights one hidden segment per explored project and shows the count, with no chat launcher', () => {
    const { container } = render(<ScoreHud />)

    act(() => {
      openProject('civic')
      openProject('ugrep')
    })

    const segs = [...container.querySelectorAll('.hud-seg')]
    expect(segs).toHaveLength(10)
    expect(container.querySelectorAll('.hud-seg.hud-seg--on')).toHaveLength(2)
    expect(segs.every((s) => s.closest('[aria-hidden="true"]'))).toBe(true)
    expect(container.textContent).toContain('PROJECTS EXPLORED')
    expect(container.textContent).toContain('2 / 10')
    expect(container.querySelector('#chat-launcher')).toBeNull()
    expect(container.textContent).not.toContain('ASK_MINA.EXE')
  })

  // Catches the bonus button showing early, or a finished visitor having no
  // way back to the banner they closed.
  it('swaps the hint for a bonus button only once complete, and the button reopens the banner', async () => {
    const store = renderHook(() => useProgress())
    const { container } = render(<ScoreHud />)
    act(() => ALL_IDS.slice(0, 9).forEach(openProject))
    expect(container.textContent).toMatch(/open them all for a bonus/i)
    expect(screen.queryByRole('button', { name: /bonus/i })).toBeNull()

    act(() => {
      openProject('access-control')
      dismissBonus()
    })
    expect(container.textContent).not.toMatch(/open them all for a bonus/i)

    await userEvent.click(screen.getByRole('button', { name: /bonus/i }))

    expect(store.result.current.bonusOpen).toBe(true)
  })
})

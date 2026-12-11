/* QuestCard: one featured "level select" card. Its single button opens the
   project (through the real progress store, never a mock) and the card flips
   from PLAY to CLEARED once explored.

   The project is a real entry with its text swapped for obvious test values,
   so the id is one the store accepts while every assertion proves the card
   reads its props. The section-level axe check covers this card's markup. */
import { beforeEach, describe, expect, it } from 'vitest'
import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import QuestCard from '../../src/components/QuestCard.jsx'
import { featured } from '../../src/data/projects.js'
import { resetProgress, useProgress } from '../../src/lib/progress.js'

const project = {
  ...featured[0],
  title: 'Quest Fixture',
  category: 'Fixture Category',
  desc: 'Does a fixture thing.',
  tags: ['Alphalang', 'Betaframe', 'Gammadb', 'Omegatool'],
  cardTags: ['Alphalang', 'Betaframe', 'Gammadb'],
  screenshot: null,
}

beforeEach(() => {
  localStorage.clear()
  act(() => resetProgress())
})

describe('QuestCard', () => {
  // Catches a dead card, or one wired to the wrong project id.
  it('opens its project when the button is clicked, then shows CLEARED instead of PLAY', async () => {
    const store = renderHook(() => useProgress())
    const { container } = render(<QuestCard project={project} />)
    expect(container.querySelector('article').textContent).toContain('PLAY')

    await userEvent.click(screen.getByRole('button', { name: /Quest Fixture/ }))

    expect(store.result.current.openId).toBe(featured[0].id)
    expect(container.textContent).toContain('CLEARED')
    expect(container.textContent).not.toContain('PLAY')
  })

  // Catches the card dumping the full stack instead of its short list.
  it('shows the category, description and card tags but not stack-only tags', () => {
    const { container } = render(<QuestCard project={project} />)
    const text = container.textContent

    for (const shown of ['Fixture Category', 'Does a fixture thing.', 'Alphalang', 'Betaframe', 'Gammadb']) {
      expect(text, shown).toContain(shown)
    }
    expect(text).not.toContain('Omegatool')
  })

  it('shows a "coming soon" placeholder and no image while there is no screenshot', () => {
    const { container } = render(<QuestCard project={project} />)

    expect(container.textContent).toContain('SCREENSHOT COMING SOON')
    expect(container.querySelectorAll('img')).toHaveLength(0)
  })

  it('shows the screenshot as one lazy-loaded image with alt text', () => {
    const { container } = render(<QuestCard project={{ ...project, screenshot: '/pics/fixture.webp' }} />)

    const imgs = container.querySelectorAll('img')
    expect(imgs).toHaveLength(1)
    expect(imgs[0].getAttribute('src')).toBe('/pics/fixture.webp')
    expect(imgs[0].getAttribute('alt')?.trim()).toBeTruthy()
    expect(imgs[0].getAttribute('loading')).toBe('lazy')
    expect(container.textContent).not.toContain('SCREENSHOT COMING SOON')
  })
})

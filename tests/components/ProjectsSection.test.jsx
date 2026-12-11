/* ProjectsSection: the "LEVEL SELECT" heading, four featured cards from
   data/projects.js, then the SIDE QUESTS list of six. The project modal is
   mounted once in App, never here.

   The axe check here also stands in for QuestCard and SideQuest, which are
   only ever rendered inside this section. */
import { beforeEach, describe, expect, it } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import ProjectsSection from '../../src/components/ProjectsSection.jsx'
import { featured, sideQuests } from '../../src/data/projects.js'
import { resetProgress } from '../../src/lib/progress.js'
import { axeViolations } from '../helpers/axe.js'

beforeEach(() => {
  localStorage.clear()
  act(() => resetProgress())
})

const buttonFor = (root, title) =>
  within(root)
    .getAllByRole('button')
    .find((b) => b.textContent.includes(title) || (b.getAttribute('aria-label') ?? '').includes(title))

describe('ProjectsSection', () => {
  // Catches a dropped map, a project rendered in the wrong group, or a modal
  // mounted per section (two dialogs on the page).
  it('renders the level select with four featured cards, then six side quests, and no modal', () => {
    const { container } = render(<ProjectsSection />)
    const section = container.querySelector('section#projects')

    expect(within(section).getByRole('heading', { level: 2, name: /PROJECTS/ })).toBeTruthy()
    expect(section.textContent).toContain('LEVEL SELECT')

    const cards = [...section.querySelectorAll('article')]
    expect(cards).toHaveLength(4)
    featured.forEach((p, i) => expect(buttonFor(cards[i], p.title), p.title).toBeTruthy())

    const sideHeading = within(section).getByRole('heading', { level: 3, name: /SIDE QUESTS/ })
    const rows = sideQuests.map((p) => buttonFor(section, p.title)?.closest('li'))
    expect(rows.every(Boolean), 'every side quest is a list item').toBe(true)
    expect(new Set(rows.map((li) => li.parentElement)).size, 'all in one list').toBe(1)
    expect(sideHeading.compareDocumentPosition(rows[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    expect(document.querySelector('dialog')).toBeNull()
  })

  it('has no axe violations', async () => {
    const { container } = render(<ProjectsSection />)

    expect(await axeViolations(container)).toEqual([])
  })
})

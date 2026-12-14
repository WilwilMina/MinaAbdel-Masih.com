/* PatchNotes: the PATCH NOTES section, one line per release from
   src/data/changelog.js, newest first. The guestbook note only shows when
   the guestbook itself does (a usable VITE_GUESTBOOK_URL), so the page never
   announces a feature a visitor cannot find.

   The real changelog is used. The version order is read from it; the v2.0
   sentence is typed out by hand. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import PatchNotes from '../../src/components/PatchNotes.jsx'
import { changelog } from '../../src/data/changelog.js'
import { axeViolations } from '../helpers/axe.js'

const URL_OK = 'https://script.google.com/macros/s/TEST/exec'

const section = () => screen.getByRole('region', { name: 'PATCH NOTES' })
const items = () => within(section()).getAllByRole('listitem')
const itemFor = (version) => items().find((li) => li.textContent.trimStart().startsWith(version))

beforeEach(() => {
  vi.stubEnv('VITE_GUESTBOOK_URL', undefined)
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('PatchNotes', () => {
  // Catches a section with no name, a lost id, or the heading at the wrong level.
  it('is a region with id "patch-notes", named by its level-2 "PATCH NOTES" heading', () => {
    render(<PatchNotes />)

    expect(section().id).toBe('patch-notes')
    expect(section().tagName).toBe('SECTION')
    expect(within(section()).getByRole('heading', { level: 2, name: 'PATCH NOTES' })).toBeTruthy()
  })

  // Catches a release dropped, shown twice, or the list re-sorted.
  it('has one list item per changelog entry, in changelog order, each starting with its version', () => {
    render(<PatchNotes />)

    const shown = items().map((li) => li.textContent.trim())

    expect(shown).toHaveLength(changelog.length)
    changelog.forEach((entry, i) => expect(shown[i].startsWith(entry.version), entry.version).toBe(true))
  })

  // Catches the date left off, the separator lost, or the notes not joined
  // into one sentence ending in a full stop.
  it('shows "v2.0 · Dec 2026" and its notes as one sentence, without the guestbook while it is hidden', () => {
    render(<PatchNotes />)

    const text = itemFor('v2.0').textContent
    expect(text).toContain('v2.0 · Dec 2026')
    expect(text).toContain('Retro redesign, terminal mode, project achievements, 2 secrets hidden.')
    expect(text).not.toMatch(/guestbook/i)
  })

  // Catches the conditional note never showing, shown as "[object Object]",
  // or added after the full stop.
  it('adds "guestbook" to the v2.0 sentence when the guestbook address is set', () => {
    vi.stubEnv('VITE_GUESTBOOK_URL', URL_OK)

    render(<PatchNotes />)

    const text = itemFor('v2.0').textContent
    expect(text).toContain('Retro redesign, terminal mode, project achievements, guestbook, 2 secrets hidden.')
    expect(text).not.toContain('[object Object]')
  })

  // The guestbook shows only for a real Apps Script address, so the note
  // must follow the same rule, not just "the variable has some value".
  it('leaves "guestbook" out when the address is set but not usable', () => {
    vi.stubEnv('VITE_GUESTBOOK_URL', 'https://evil.example/macros/s/x/exec')

    render(<PatchNotes />)

    expect(itemFor('v2.0').textContent).not.toMatch(/guestbook/i)
  })

  // v1.0's date is left for Mina to fill in. Catches " · null", a dangling
  // " · ", or "undefined" in its place.
  it('shows v1.0 with no date and no separator', () => {
    render(<PatchNotes />)

    const text = itemFor('v1.0').textContent
    expect(text).toContain('First launch, React + Vite.')
    expect(text).not.toContain('·')
    expect(text).not.toMatch(/null|undefined/)
  })

  it('has no axe violations', async () => {
    vi.stubEnv('VITE_GUESTBOOK_URL', URL_OK)
    const { container } = render(<PatchNotes />)

    expect(await axeViolations(container)).toEqual([])
  })
})

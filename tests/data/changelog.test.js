// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* changelog.js — the data behind the PATCH NOTES section, newest first.
   Pins the shape PatchNotes.jsx relies on and the order of the two
   releases, not the wording of each note (PatchNotes.test.jsx checks the
   sentence the page shows). */
import { describe, expect, it } from 'vitest'
import { changelog } from '../../src/data/changelog.js'

const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== ''

describe('changelog', () => {
  // Catches a release with no version, one written "2.0" (the page shows it
  // as is), or a copy-pasted entry left with the same version.
  it('every entry has a non-empty version starting with "v", and no version appears twice', () => {
    expect(Array.isArray(changelog)).toBe(true)
    expect(changelog.length).toBeGreaterThan(0)

    const versions = changelog.map((entry) => entry.version)
    expect(versions.filter((v) => !isNonEmptyString(v) || !v.startsWith('v'))).toEqual([])
    expect(new Set(versions).size).toBe(versions.length)
  })

  // Catches a date of '' or 'null' (the page would print " · " or " · null"),
  // and the placeholder "[DATE]" shipped as text.
  it('every date is a non-empty string or null, and none is a placeholder', () => {
    const bad = changelog.filter(
      (entry) => !(entry.date === null || (isNonEmptyString(entry.date) && !/\[DATE\]|null/i.test(entry.date)))
    )

    expect(bad.map((entry) => entry.version)).toEqual([])
  })

  // Catches an empty release line, an empty note (", ,"), or a conditional
  // note that names a feature the page does not know how to check.
  it('every entry has notes, each a non-empty string or { text, needs: "guestbook" }', () => {
    const badNote = (note) =>
      !(isNonEmptyString(note) || (note && isNonEmptyString(note.text) && note.needs === 'guestbook'))

    const bad = changelog.filter(
      (entry) => !Array.isArray(entry.notes) || entry.notes.length === 0 || entry.notes.some(badNote)
    )

    expect(bad.map((entry) => entry.version)).toEqual([])
  })

  // Newest first. Catches the list being appended to at the bottom.
  it('lists v2.0 (Dec 2026) before v1.0', () => {
    const versions = changelog.map((entry) => entry.version)

    expect(versions).toContain('v2.0')
    expect(versions).toContain('v1.0')
    expect(versions.indexOf('v2.0')).toBeLessThan(versions.indexOf('v1.0'))
    expect(changelog.find((entry) => entry.version === 'v2.0').date).toBe('Dec 2026')
  })

  // The guestbook ships hidden until its address is set; its note must be
  // the conditional kind, or v2.0 would announce a feature nobody can see.
  it('marks the v2.0 guestbook note as needing the guestbook', () => {
    const v2 = changelog.find((entry) => entry.version === 'v2.0')

    const guestbookNotes = v2.notes.filter((note) => /guestbook/i.test(typeof note === 'string' ? note : note.text))

    expect(guestbookNotes).toEqual([{ text: 'guestbook', needs: 'guestbook' }])
  })
})

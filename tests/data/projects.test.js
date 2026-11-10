/* repoStatus answers one question — "where does this project's source live?" —
   for every caller (featured rows, cards, and the assistant's prompt). */
import { describe, expect, it } from 'vitest'
import { repoStatus } from '../../src/data/projects.js'

describe('repoStatus', () => {
  it.each([
    {
      name: 'a real GitHub URL is public and carries that URL',
      project: { github: 'https://github.com/someone/thing' },
      want: { kind: 'public', url: 'https://github.com/someone/thing' },
    },
    {
      name: 'a locked course project is private',
      project: { locked: true },
      want: { kind: 'private' },
    },
    {
      name: 'a locked project stays private even if it also has a GitHub URL',
      project: { locked: true, github: 'https://github.com/someone/secret' },
      want: { kind: 'private' },
    },
    {
      name: "the '#' placeholder is unpublished, not a link",
      project: { github: '#' },
      want: { kind: 'unpublished' },
    },
    {
      name: 'a project with no github field is unpublished',
      project: {},
      want: { kind: 'unpublished' },
    },
  ])('$name', ({ project, want }) => {
    expect(repoStatus(project)).toEqual(want)
  })
})
